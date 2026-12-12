import { AsyncLocalStorage } from "node:async_hooks";
import { readFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";

// Development and hosting both execute PostgreSQL. PGlite needs no cloud account.
export async function openDatabase(
  path = process.env.LOCAL_DATABASE_DIR || "./data/postgres",
  { url = process.env.DATABASE_URL, migrate = !process.env.VERCEL, plan = "monolith" } = {},
) {
  let engine, pool;
  if (url) {
    const connection = new URL(url);
    let ssl;
    if (!["localhost", "127.0.0.1", "[::1]"].includes(connection.hostname)) {
      ssl = { rejectUnauthorized: true };
      if (/^(?:[a-z0-9-]+\.pooler\.supabase\.com|db\.[a-z0-9]+\.supabase\.co)$/.test(connection.hostname)) {
        ssl.ca = await readFile(new URL("../certs/supabase-ca-2021.crt", import.meta.url), "utf8");
      }
      // A URL sslmode must not override the verified CA/hostname configuration.
      for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey", "ssl", "uselibpqcompat"]) connection.searchParams.delete(key);
    }
    const { default: pg } = await import("pg");
    pg.types.setTypeParser(20, Number);
    pg.types.setTypeParser(1700, Number);
    pool = new pg.Pool({
      connectionString: connection.href,
      ...(ssl ? { ssl } : {}),
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      allowExitOnIdle: true,
    });
    pool.on("error", () => console.error("Database connection interrupted."));
    engine = pool;
  } else {
    if (process.env.VERCEL)
      throw new Error("DATABASE_URL is required on Vercel.");
    const { PGlite } = await import("@electric-sql/pglite");
    if (path !== ":memory:")
      await mkdir(dirname(resolve(path)), { recursive: true });
    engine = new PGlite(path === ":memory:" ? undefined : resolve(path));
    await engine.waitReady;
  }
  const context = new AsyncLocalStorage();
  let savepoint = 0;
  function sql(source) {
    let index = 0;
    return source.replace(/\?/g, () => `$${++index}`);
  }
  const db = {
    kind: pool ? "postgres" : "pglite",
    prepare(source) {
      const statement = sql(source);
      const execute = (args) =>
        (context.getStore() || engine).query(statement, args);
      return {
        async all(...args) {
          return (await execute(args)).rows;
        },
        async get(...args) {
          return (await execute(args)).rows[0];
        },
        async run(...args) {
          const result = await execute(args);
          return { changes: result.rowCount ?? result.affectedRows ?? 0 };
        },
      };
    },
    async exec(source) {
      const client = context.getStore() || engine;
      return client.exec ? client.exec(source) : client.query(source);
    },
    async transaction(callback) {
      const nested = context.getStore();
      if (nested) {
        const name = `nested_${++savepoint}`;
        await nested.query(`SAVEPOINT ${name}`);
        try {
          const result = await callback();
          await nested.query(`RELEASE SAVEPOINT ${name}`);
          return result;
        } catch (error) {
          await nested.query(`ROLLBACK TO SAVEPOINT ${name}`);
          await nested.query(`RELEASE SAVEPOINT ${name}`);
          throw error;
        }
      }
      if (!pool)
        return engine.transaction((client) => context.run(client, callback));
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(7312049)");
        const result = await context.run(client, callback);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    async close() {
      return pool ? pool.end() : engine.close();
    },
  };
  if (migrate) {
    try {
      await migrateDatabase(db, plan);
    } catch (error) {
      await db.close();
      throw error;
    }
  }
  return db;
}
export const transaction = (db, callback) => db.transaction(callback);
export function openServiceDatabase() {
  if (!process.env.DATABASE_URL) throw new Error("Start the local cluster with npm start or configure this service's DATABASE_URL.");
  return openDatabase(undefined, { url: process.env.DATABASE_URL, migrate: false });
}
const monolithMigrations = [
  [1, "./schema.sql"],
  [2, "./migrations/002-local-features.sql"],
  [3, "./migrations/003-schools.sql"],
  [4, "./migrations/004-project-identity.sql"],
  [5, "./migrations/005-campus-buildings.sql"],
  [6, "./migrations/006-report-archive.sql"],
];
export const migrationPlans = {
  monolith: monolithMigrations,
  feedback: [...monolithMigrations, [101, "./migrations/101-feedback-service-split.sql"]],
  workflow: [[201, "./migrations/workflow/201-workflow-schema.sql"]],
};
export async function migrateDatabase(db, plan = "monolith") {
  const steps = migrationPlans[plan];
  if (!steps) throw new Error("Unknown migration plan: " + plan);
  await db.transaction(async () => {
    await db.exec(
      "CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)",
    );
    for (const [version, file] of steps) {
      if (
        await db
          .prepare("SELECT version FROM schema_migrations WHERE version=?")
          .get(version)
      )
        continue;
      await db.exec(await readFile(new URL(file, import.meta.url), "utf8"));
      await db
        .prepare("INSERT INTO schema_migrations VALUES (?,?)")
        .run(version, new Date().toISOString());
    }
  });
}
export async function seedLocations(db, plan = "monolith") {
  // The versioned migration owns the catalog. Re-running setup must not restore
  // retired demo choices or overwrite future catalog migrations.
  await migrateDatabase(db, plan);
  return (
    await db.prepare("SELECT COUNT(*) AS n FROM locations WHERE active=1").get()
  ).n;
}
const workflowTables = {
  weekly_summaries: [
    "id",
    "school_id",
    "start_at",
    "end_at",
    "category",
    "content",
    "stats_json",
    "evidence_json",
    "source",
    "status",
    "created_by",
    "created_at",
    "published_at",
  ],
  ai_jobs: ["report_id", "status", "attempts", "error_code", "result_json", "updated_at"],
  ai_usage: ["id", "task", "created_at"],
};
export async function moveWorkflowTables(source, target) {
  for (const [table, columns] of Object.entries(workflowTables)) {
    const present = await source
      .prepare("SELECT 1 AS found FROM information_schema.tables WHERE table_schema='public' AND table_name=?")
      .get(table);
    if (!present) continue;
    const rows = await source.prepare(`SELECT ${columns.join(",")} FROM ${table}`).all();
    const insert = `INSERT INTO ${table}(${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")}) ON CONFLICT DO NOTHING`;
    await target.transaction(async () => {
      for (const row of rows) await target.prepare(insert).run(...columns.map((column) => row[column]));
    });
  }
}
