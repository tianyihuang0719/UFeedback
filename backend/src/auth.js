import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { choice, DEPARTMENTS, fail, fields, text } from "./errors.js";
import { transaction } from "./db.js";
const scrypt = promisify(scryptCallback);
export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const publicUser = (user) => ({
  id: user.id,
  username: user.username,
  displayName: user.display_name,
  role: user.role,
  department: user.department,
  schoolId: user.school_id,
});
function usernameValue(value) {
  const name = text(value, "username", { min: 3, max: 40 }).toLowerCase();
  if (!/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(name))
    fail(
      400,
      "INVALID_USERNAME",
      "Use 3–40 letters, numbers, dots, underscores or hyphens.",
    );
  return name;
}
async function passwordHash(password) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128
  )
    fail(400, "INVALID_PASSWORD", "Password must contain 12–128 characters.");
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}
const dummyHash = await passwordHash(newToken());
async function verifyPassword(password, encoded) {
  const [, salt, expected] = encoded.split("$");
  const key = await scrypt(password, salt, 64);
  return timingSafeEqual(key, Buffer.from(expected, "hex"));
}
async function createUserImpl(db, input, { privileged = false } = {}) {
  fields(
    input,
    privileged
      ? [
          "username",
          "schoolId",
          "email",
          "password",
          "displayName",
          "role",
          "department",
        ]
      : ["username", "schoolId", "password", "displayName"],
    privileged
      ? ["password", "displayName"]
      : ["username", "schoolId", "password", "displayName"],
  );
  const username = usernameValue(
    input.username || (privileged ? input.email?.split("@")[0] : undefined),
  );
  const schoolId = text(
    input.schoolId || (privileged ? "uw-tacoma" : undefined),
    "schoolId",
    { max: 80 },
  );
  if (
    !(await db
      .prepare("SELECT id FROM schools WHERE id=? AND active=1")
      .get(schoolId))
  )
    fail(400, "INVALID_SCHOOL", "Choose an available school.");
  const displayName = text(input.displayName, "displayName", { max: 80 });
  const role = privileged
    ? choice(input.role || "student", "role", ["student", "staff", "admin"])
    : "student";
  const department =
    role === "staff"
      ? choice(input.department, "department", DEPARTMENTS)
      : null;
  const encoded = await passwordHash(input.password);
  const id = randomUUID();
  try {
    await db
      .prepare(
        "INSERT INTO users(id,username,school_id,email,display_name,password_hash,role,department,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      )
      .run(
        id,
        username,
        schoolId,
        privileged ? input.email || null : null,
        displayName,
        encoded,
        role,
        department,
        new Date().toISOString(),
      );
  } catch (error) {
    if (error.code === "23505")
      fail(409, "USERNAME_EXISTS", "This username is already taken.");
    throw error;
  }
  return publicUser(await db.prepare("SELECT * FROM users WHERE id=?").get(id));
}
async function createSessionImpl(db, userId, hours = 24) {
  const token = newToken(),
    createdAt = new Date().toISOString(),
    expiresAt = new Date(Date.now() + hours * 3600000).toISOString();
  await db.prepare("DELETE FROM sessions WHERE expires_at<=?").run(createdAt);
  await db
    .prepare(
      "INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)",
    )
    .run(hashToken(token), userId, expiresAt, createdAt);
  return { token, expiresAt };
}
export async function login(db, input, hours) {
  fields(input, ["username", "password"], ["username", "password"]);
  const username = usernameValue(input.username);
  if (typeof input.password !== "string" || input.password.length > 128)
    fail(401, "INVALID_CREDENTIALS", "Incorrect username or password.");
  const user = await db
    .prepare("SELECT * FROM users WHERE lower(username)=?")
    .get(username);
  const valid = await verifyPassword(
    input.password,
    user?.password_hash || dummyHash,
  );
  if (!user || !valid)
    fail(401, "INVALID_CREDENTIALS", "Incorrect username or password.");
  return transaction(db, async () => {
    const current = await db
      .prepare("SELECT * FROM users WHERE id=? FOR UPDATE")
      .get(user.id);
    if (!current || current.password_hash !== user.password_hash)
      fail(401, "INVALID_CREDENTIALS", "Incorrect username or password.");
    return {
      user: publicUser(current),
      ...(await createSession(db, current.id, hours)),
    };
  });
}
export async function issueRecoveryCode(db, userId) {
  const recoveryCode = newToken();
  await db
    .prepare("UPDATE users SET recovery_hash=? WHERE id=?")
    .run(hashToken(recoveryCode), userId);
  return recoveryCode;
}
export async function recoverAccount(db, input) {
  fields(
    input,
    ["username", "recoveryCode", "password"],
    ["username", "recoveryCode", "password"],
  );
  const username = usernameValue(input.username);
  const code = text(input.recoveryCode, "recoveryCode", { min: 43, max: 43 });
  const encoded = await passwordHash(input.password);
  return transaction(db, async () => {
    const row = await db
      .prepare(
        "SELECT id FROM users WHERE lower(username)=? AND recovery_hash=? FOR UPDATE",
      )
      .get(username, hashToken(code));
    if (!row)
      fail(400, "INVALID_RECOVERY", "Username or recovery code is incorrect.");
    await db
      .prepare("UPDATE users SET password_hash=?,recovery_hash=NULL WHERE id=?")
      .run(encoded, row.id);
    await db.prepare("DELETE FROM sessions WHERE user_id=?").run(row.id);
    return { recoveryCode: await issueRecoveryCode(db, row.id) };
  });
}
export async function rotateRecoveryCode(db, user, input) {
  fields(input, ["password"], ["password"]);
  if (typeof input.password !== "string" || input.password.length > 128)
    fail(401, "INVALID_CREDENTIALS", "Incorrect password.");
  const row = await db
    .prepare("SELECT password_hash FROM users WHERE id=?")
    .get(user.id);
  if (!row || !(await verifyPassword(input.password, row.password_hash)))
    fail(401, "INVALID_CREDENTIALS", "Incorrect password.");
  return transaction(db, async () => {
    const current = await db
      .prepare("SELECT password_hash FROM users WHERE id=? FOR UPDATE")
      .get(user.id);
    if (!current || current.password_hash !== row.password_hash)
      fail(401, "INVALID_CREDENTIALS", "Incorrect password.");
    return { recoveryCode: await issueRecoveryCode(db, user.id) };
  });
}
export function optionalAuth(db) {
  return async (req, _res, next) => {
    const header = req.get("authorization");
    if (!header) return next();
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header);
    if (!match) return next(new ErrorWithAuth());
    const row = await db
      .prepare(
        "SELECT u.*,s.token_hash AS session_hash FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?",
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
  if (!["staff", "admin"].includes(req.user.role))
    return next(
      Object.assign(new Error("Staff access is required."), {
        status: 403,
        code: "FORBIDDEN",
      }),
    );
  next();
}

export const createUser = (db, ...args) =>
  transaction(db, () => createUserImpl(db, ...args));

export const createSession = (db, ...args) =>
  transaction(db, () => createSessionImpl(db, ...args));
