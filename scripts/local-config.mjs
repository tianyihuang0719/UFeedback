import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { constants } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { root } from "./run.mjs";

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

export async function aiSettings() {
  try {
    await copyFile(
      join(aiDirectory, ".env.example"),
      join(aiDirectory, ".env"),
      constants.COPYFILE_EXCL,
    );
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const file = parseEnv(await readFile(join(aiDirectory, ".env"), "utf8"));
  return Object.fromEntries(
    ["AI_ENABLED", "GROQ_API_KEY", "GROQ_MODEL"].map((key) => [
      key,
      process.env[key] ?? file[key] ?? "",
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
