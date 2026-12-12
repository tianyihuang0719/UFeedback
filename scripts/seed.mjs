import { existsSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { openDatabase, seedLocations } from "../backend/src/db.js";
import { createUser } from "../backend/src/auth.js";
import { seedSampleReports } from "../backend/src/sample-data.js";
import { localDirectory, localSecrets, localDatabaseURL, prepareDatabases } from "./local-config.mjs";

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}


const secrets = await localSecrets(localDirectory);
const supplied = process.env.DATABASE_URL || process.env.PHASE3_DATABASE_URL;
const url = supplied || localDatabaseURL(secrets, 55432);
let postgres;

if (!supplied && !(await portOpen(55432))) {
  const dbDir = join(localDirectory, "postgres");
  postgres = new EmbeddedPostgres({
    databaseDir: dbDir,
    port: 55432,
    user: "ufeedback",
    password: secrets.postgres,
    authMethod: "scram-sha-256",
    persistent: true,
    autoRehydrateSymlinks: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-h", "127.0.0.1"],
    onLog() {},
    onError(message) {
      console.error(String(message));
    },
  });
  if (!existsSync(join(dbDir, "PG_VERSION"))) await postgres.initialise();
  await postgres.start();
}

const local = ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname);
if (local) await prepareDatabases(url);
const plan = local ? "feedback" : "monolith";
const db = await openDatabase(undefined, { url, migrate: true, plan });
try {
  const locationsCount = await seedLocations(db, plan);
  const seeded = await seedSampleReports(db);
  if (process.env.DEMO_PASSWORD) {
    for (const [username, role, department] of [
      ["demo.admin", "admin"],
      ["demo.student", "student"],
      ["demo.facilities", "staff", "facilities"],
      ["demo.dining", "staff", "dining"],
    ]) {
      const existing = await db
        .prepare("SELECT id FROM users WHERE lower(username) = ?")
        .get(username);
      if (!existing) {
        await createUser(
          db,
          {
            username,
            schoolId: "uw-tacoma",
            displayName: `Demo ${role}`,
            password: process.env.DEMO_PASSWORD,
            role,
            department,
          },
          { privileged: true },
        );
      }
    }
  }
  console.log(`Seeded ${locationsCount} campus locations and ${seeded} new feedback reports.`);
} finally {
  await db.close();
  if (postgres) await postgres.stop();
}
