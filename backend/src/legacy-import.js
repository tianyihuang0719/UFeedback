import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { transaction } from "./db.js";
export const DATA_TABLES = [
  "schools",
  "users",
  "locations",
  "issues",
  "reports",
  "sessions",
  "tickets",
  "status_history",
  "issue_updates",
  "weekly_summaries",
  "photos",
  "ai_jobs",
  "notification_outbox",
  "external_identities",
  "oidc_flows",
  "login_exchanges",
  "scheduled_runs",
  "ai_usage",
];
export async function importRows(db, data, { legacy = false } = {}) {
  return transaction(db, async () => {
    if (
      (await db.prepare("SELECT COUNT(*) AS n FROM users").get()).n ||
      (await db.prepare("SELECT COUNT(*) AS n FROM reports").get()).n
    )
      throw new Error(
        "Import requires an empty target. Existing records are never overwritten.",
      );
    const usernames = new Set();
    const mapping = [];
    const merges = [];
    for (const table of DATA_TABLES) {
      for (const original of data[table] || []) {
        const row = { ...original };
        if (legacy && table === "users") {
          let base = (row.email?.split("@")[0] || "user")
            .toLowerCase()
            .replace(/[^a-z0-9_.-]/g, "_")
            .slice(0, 30);
          if (!/^[a-z0-9]/.test(base) || base.length < 3) base = "user_" + base;
          let username = base,
            index = 1;
          while (usernames.has(username)) username = base + "_" + index++;
          usernames.add(username);
          row.username = username;
          row.school_id = "uw-tacoma";
          mapping.push({ id: row.id, username });
        }
        if (table === "issues" && row.merged_into) {
          merges.push([row.merged_into, row.id]);
          row.merged_into = null;
        }
        const columns = Object.keys(row);
        // The target schema, not untrusted import text, defines allowed columns.
        const allowed = new Set(
          (
            await db
              .prepare(
                "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=?",
              )
              .all(table)
          ).map((x) => x.column_name),
        );
        if (columns.some((c) => !allowed.has(c)))
          throw new Error(`Unknown column in ${table}.`);
        const conflict = ["schools", "locations"].includes(table)
          ? " ON CONFLICT(id) DO UPDATE SET " +
            columns
              .filter((c) => c !== "id")
              .map((c) => `"${c}"=excluded."${c}"`)
              .join(",")
          : "";
        await db
          .prepare(
            `INSERT INTO ${table}(${columns.map((c) => `"${c}"`).join(",")}) VALUES (${columns.map(() => "?").join(",")})${conflict}`,
          )
          .run(...columns.map((c) => row[c]));
      }
    }
    for (const [target, id] of merges)
      await db
        .prepare("UPDATE issues SET merged_into=? WHERE id=?")
        .run(target, id);
    return { users: mapping, reportCount: (data.reports || []).length };
  });
}
export async function importSQLite(db, file) {
  const { DatabaseSync } = await import("node:sqlite");
  const before = createHash("sha256").update(readFileSync(file)).digest("hex");
  const source = new DatabaseSync(file, { readOnly: true });
  let data = {};
  try {
    source.exec("BEGIN");
    const available = new Set(
      source
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((x) => x.name),
    );
    for (const table of DATA_TABLES)
      if (available.has(table))
        data[table] = source.prepare(`SELECT * FROM ${table}`).all();
  } finally {
    source.exec("ROLLBACK");
    source.close();
  }
  if (createHash("sha256").update(readFileSync(file)).digest("hex") !== before)
    throw new Error("Source database changed during import.");
  return importRows(db, data, { legacy: true });
}
