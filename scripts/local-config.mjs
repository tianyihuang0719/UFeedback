import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { constants } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { root } from "./run.mjs";
import { openDatabase, migrateDatabase, moveWorkflowTables } from "../backend/src/db.js";

export const localDirectory = join(root, "backend", "data", "phase3");
export const aiDirectory = join(root, "backend", "ai-service");
export async function localSecrets(directory = localDirectory) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, "local-secrets.json");
  try {
    const keys = Object.fromEntries(
      ["feedback", "workflow", "ai", "postgres"].map((name) => [
        name,
        randomBytes(32).toString("base64url"),
      ]),
    );
    await writeFile(file, JSON.stringify(keys), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  return JSON.parse(await readFile(file, "utf8"));
}

export async function aiSettings(directory = aiDirectory, env = process.env) {
  try {
    await copyFile(
      join(directory, ".env.example"),
      join(directory, ".env"),
      constants.COPYFILE_EXCL,
    );
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const file = parseEnv(await readFile(join(directory, ".env"), "utf8"));
  return Object.fromEntries(
    ["AI_MODE", "AI_ENABLED", "GROQ_API_KEY", "GROQ_MODEL", "GROQ_FALLBACK_MODEL"].map((key) => [
      key,
      env[key] ?? file[key] ?? "",
    ]),
  );
}

export function localDatabaseURL(
  secrets,
  port = 55432,
  supplied = process.env.PHASE3_DATABASE_URL,
) {
  if (supplied) {
    const url = new URL(supplied);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    )
      throw new Error("PHASE3_DATABASE_URL must point to a local development PostgreSQL database.");
    return supplied;
  }
  return "postgresql://ufeedback:" + secrets.postgres + "@127.0.0.1:" + port + "/postgres";
}

export function workflowDatabaseURL(
  feedbackURL,
  supplied = process.env.PHASE3_WORKFLOW_DATABASE_URL,
) {
  const url = new URL(supplied || feedbackURL);
  if (!supplied) url.pathname = "/ufeedback_workflow";
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  )
    throw new Error("PHASE3_WORKFLOW_DATABASE_URL must point to a local development PostgreSQL database.");
  if (url.href === new URL(feedbackURL).href)
    throw new Error("The workflow service needs its own database, separate from the feedback service.");
  return url.href;
}

export async function ensureDatabase(adminURL, targetURL) {
  const name = decodeURIComponent(new URL(targetURL).pathname.slice(1));
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(name))
    throw new Error("Database names must use lowercase letters, digits and underscores.");
  const admin = await openDatabase(undefined, { url: adminURL, migrate: false });
  try {
    const exists = await admin.prepare("SELECT 1 AS found FROM pg_database WHERE datname=?").get(name);
    if (!exists) await admin.exec(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.close();
  }
}

export async function prepareDatabases(feedbackURL) {
  const workflowURL = workflowDatabaseURL(feedbackURL);
  await ensureDatabase(feedbackURL, workflowURL);
  const workflow = await openDatabase(undefined, { url: workflowURL, migrate: true, plan: "workflow" });
  try {
    const feedback = await openDatabase(undefined, { url: feedbackURL, migrate: false });
    try {
      await migrateDatabase(feedback, "monolith");
      await moveWorkflowTables(feedback, workflow);
      await migrateDatabase(feedback, "feedback");
    } finally {
      await feedback.close();
    }
  } finally {
    await workflow.close();
  }
  return { feedback: feedbackURL, workflow: workflowURL };
}
