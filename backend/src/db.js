import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export function openDatabase(
  path = process.env.DATABASE_PATH || "./data/ufeedback.sqlite",
) {
  if (path !== ":memory:")
    mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path, { timeout: 5000 });
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)",
  );
  transaction(db, () => {
    const migrations = [
      [1, "./schema.sql"],
      [2, "./migrations/002-local-features.sql"],
    ];
    for (const [version, file] of migrations) {
      if (
        db
          .prepare("SELECT version FROM schema_migrations WHERE version = ?")
          .get(version)
      )
        continue;
      db.exec(readFileSync(new URL(file, import.meta.url), "utf8"));
      db.prepare(
        "INSERT INTO schema_migrations(version, applied_at) VALUES (?, ?)",
      ).run(version, new Date().toISOString());
    }
  });
  return db;
}

// Keep callbacks synchronous: no network calls or await while holding a transaction.
const depth = new WeakMap();
let savepointCounter = 0;
export function transaction(db, callback) {
  const nested = depth.has(db);
  const savepoint = `transaction_${++savepointCounter}`;
  db.exec(nested ? `SAVEPOINT ${savepoint}` : "BEGIN IMMEDIATE");
  depth.set(db, (depth.get(db) || 0) + 1);
  try {
    const result = callback();
    db.exec(nested ? `RELEASE ${savepoint}` : "COMMIT");
    return result;
  } catch (error) {
    db.exec(nested ? `ROLLBACK TO ${savepoint}` : "ROLLBACK");
    if (nested) db.exec(`RELEASE ${savepoint}`);
    throw error;
  } finally {
    const level = depth.get(db) - 1;
    if (level) depth.set(db, level);
    else depth.delete(db);
  }
}

export function seedLocations(db) {
  const rows = [
    ["GWP320", "GWP 320", "GWP"],
    ["DINING-DEMO", "Demo dining hall", "Demo campus"],
    ["EVENT-DEMO", "Demo event space", "Demo campus"],
  ];
  transaction(db, () => {
    const insert = db.prepare(
      "INSERT OR IGNORE INTO locations(id, name, building) VALUES (?, ?, ?)",
    );
    for (const row of rows) insert.run(...row);
  });
  return rows.length;
}
