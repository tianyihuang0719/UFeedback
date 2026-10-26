import { createApp } from "./app.js";
import { openDatabase } from "./db.js";
import { startScheduler } from "./scheduler.js";

function setting(name, fallback, min, max) {
  const value = process.env[name] ?? String(fallback);
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return Number(value);
}

const port = setting("PORT", 3001, 1, 65535);
const sessionHours = setting("SESSION_HOURS", 24, 1, 168);
const origins = (
  process.env.CORS_ORIGINS ||
  "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001"
)
  .split(",")
  .map((value) => {
    const origin = new URL(value.trim());
    if (
      !["http:", "https:"].includes(origin.protocol) ||
      origin.origin !== value.trim()
    ) {
      throw new Error(
        "CORS_ORIGINS must contain exact HTTP(S) origins without paths or trailing slashes.",
      );
    }
    return origin.origin;
  });
if (process.env.TRUST_PROXY && !["0", "1"].includes(process.env.TRUST_PROXY)) {
  throw new Error("TRUST_PROXY must be 0 or 1.");
}
const db = openDatabase();
const app = createApp({
  db,
  origins,
  sessionHours,
  trustProxy: process.env.TRUST_PROXY === "1",
});
app.locals.services.ai.recover();
const scheduler = startScheduler(db, app.locals.services);
const host = process.env.HOST || "127.0.0.1";
const server = app.listen(port, host, () =>
  console.log(`UFeedback API listening on http://${host}:${port}`),
);
server.on("error", (error) => {
  console.error(`Unable to start UFeedback: ${error.code || error.message}`);
  db.close();
  process.exitCode = 1;
});
function shutdown() {
  scheduler.stop();
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
