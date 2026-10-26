import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export function openDatabase(path = process.env.DATABASE_PATH || './data/ufeedback.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path, { timeout: 5000 });
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  transaction(db, () => {
    db.exec(schema);
    db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (1, ?)')
      .run(new Date().toISOString());
  });
  return db;
}

// Keep callbacks synchronous: no network calls or await while holding a transaction.
export function transaction(db, callback) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function seedLocations(db) {
  const rows = [
    ['GWP320', 'GWP 320', 'GWP'],
    ['DINING-DEMO', 'Demo dining hall', 'Demo campus'],
    ['EVENT-DEMO', 'Demo event space', 'Demo campus'],
  ];
  transaction(db, () => {
    const insert = db.prepare('INSERT OR IGNORE INTO locations(id, name, building) VALUES (?, ?, ?)');
    for (const row of rows) insert.run(...row);
  });
  return rows.length;
}
