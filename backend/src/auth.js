import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { choice, DEPARTMENTS, fail, fields, text } from "./errors.js";

const scrypt = promisify(scryptCallback);
export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  displayName: user.display_name,
  role: user.role,
  department: user.department,
});

function emailAddress(value) {
  const email = text(value, "email", { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    fail(400, "INVALID_EMAIL", "A valid email is required.");
  return email;
}

async function passwordHash(password) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128
  ) {
    fail(400, "INVALID_PASSWORD", "Password must contain 12-128 characters.");
  }
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}

// A real scrypt hash keeps unknown-account login paths comparable to password checks.
const dummyHash = await passwordHash(randomBytes(32).toString("hex"));

async function verifyPassword(password, encoded) {
  const [, salt, expected] = encoded.split("$");
  const key = await scrypt(password, salt, 64);
  return timingSafeEqual(key, Buffer.from(expected, "hex"));
}

export async function createUser(db, input, { privileged = false } = {}) {
  fields(
    input,
    privileged
      ? ["email", "password", "displayName", "role", "department"]
      : ["email", "password", "displayName"],
    ["email", "password", "displayName"],
  );
  const email = emailAddress(input.email);
  const displayName = text(input.displayName, "displayName", { max: 80 });
  const role = privileged
    ? choice(input.role || "student", "role", ["student", "staff", "admin"])
    : "student";
  const department =
    role === "staff"
      ? choice(input.department, "department", DEPARTMENTS)
      : null;
  const encoded = await passwordHash(input.password);
  const userId = randomUUID();
  try {
    db.prepare(
      `INSERT INTO users(id, email, display_name, password_hash, role, department, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      userId,
      email,
      displayName,
      encoded,
      role,
      department,
      new Date().toISOString(),
    );
  } catch (error) {
    if (
      String(error.message).includes("UNIQUE constraint failed: users.email")
    ) {
      fail(409, "EMAIL_EXISTS", "An account with this email already exists.");
    }
    throw error;
  }
  return publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(userId));
}

export function createSession(db, userId, hours = 24) {
  const token = newToken();
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + hours * 3600000).toISOString();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(createdAt);
  db.prepare(
    "INSERT INTO sessions(token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
  ).run(hashToken(token), userId, expiresAt, createdAt);
  return { token, expiresAt };
}

export async function login(db, input, hours) {
  fields(input, ["email", "password"], ["email", "password"]);
  const email = emailAddress(input.email);
  if (typeof input.password !== "string" || input.password.length > 128) {
    fail(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  const valid = await verifyPassword(
    input.password,
    user?.password_hash || dummyHash,
  );
  if (!user || !valid)
    fail(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  return { user: publicUser(user), ...createSession(db, user.id, hours) };
}

export function optionalAuth(db) {
  return (req, _res, next) => {
    const header = req.get("authorization");
    if (!header) return next();
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header);
    if (!match) return next(new ErrorWithAuth());
    const row = db
      .prepare(
        `SELECT u.*, s.token_hash AS session_hash FROM sessions s
      JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .get(hashToken(match[1]), new Date().toISOString());
    if (!row) return next(new ErrorWithAuth());
    req.user = publicUser(row);
    req.sessionHash = row.session_hash;
    next();
  };
}

class ErrorWithAuth extends Error {
  constructor() {
    super("A valid, unexpired session is required.");
    this.status = 401;
    this.code = "UNAUTHENTICATED";
  }
}

export function requireUser(req, _res, next) {
  if (!req.user) return next(new ErrorWithAuth());
  next();
}

export function requireStaff(req, _res, next) {
  if (!req.user) return next(new ErrorWithAuth());
  if (!["staff", "admin"].includes(req.user.role)) {
    return next(
      Object.assign(new Error("Staff access is required."), {
        status: 403,
        code: "FORBIDDEN",
      }),
    );
  }
  next();
}
