import { DATA_TABLES } from "./legacy-import.js";
export async function assertDedicatedDatabase(db) {
  const tables = (
    await db
      .prepare("SELECT tablename FROM pg_tables WHERE schemaname='public'")
      .all()
  ).map((x) => x.tablename);
  if (!tables.length) return;
  const expected = new Set([
    ...DATA_TABLES,
    "schema_migrations",
    "rate_limits",
    "ufeedback_app",
  ]);
  if (
    !tables.includes("ufeedback_app") ||
    tables.some((name) => !expected.has(name))
  )
    throw new Error(
      "This database contains another application. Use a dedicated empty Supabase project; existing tables will not be changed.",
    );
  if (
    !(await db
      .prepare("SELECT id FROM ufeedback_app WHERE id='ufeedback'")
      .get())
  )
    throw new Error("UFeedback project identity is missing.");
}
