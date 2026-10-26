import { assertDedicatedDatabase } from "./deployment.js";
import { openDatabase, seedLocations, migrateDatabase } from "./db.js";
const env = process.env;
for (const name of [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
])
  if (!env[name]) throw new Error(`${name} is required. No changes made.`);
const url = new URL(env.SUPABASE_URL);
if (url.protocol !== "https:")
  throw new Error("Use the HTTPS Supabase project URL.");
const bucket = env.SUPABASE_STORAGE_BUCKET || "feedback-photos";
if (!/^[a-z0-9-]{1,63}$/.test(bucket)) throw new Error("Invalid bucket name.");
const headers = {
  apikey: env.SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json",
};
async function request(path, method = "GET", body) {
  return fetch(`${url.origin}/storage/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
}
const db = await openDatabase(undefined, {
  url: env.DATABASE_URL,
  migrate: false,
});
try {
  await assertDedicatedDatabase(db);
  const existing = await request(`/bucket/${bucket}`);
  if (existing.ok) {
    const info = await existing.json();
    if (info.public)
      throw new Error(
        "The selected bucket is public. Choose a new private bucket before continuing.",
      );
  } else if (existing.status === 404 || existing.status === 400) {
    const created = await request("/bucket", "POST", {
      id: bucket,
      name: bucket,
      public: false,
      file_size_limit: 3 * 1024 * 1024,
      allowed_mime_types: ["image/webp"],
    });
    if (!created.ok)
      throw new Error(
        "Private bucket could not be created. Check the server-only storage key and free plan quota.",
      );
  } else
    throw new Error(
      "Cannot verify the private bucket. Check project configuration.",
    );

  await migrateDatabase(db);
  await seedLocations(db);
  console.log(
    "PostgreSQL migrations and private storage are ready. No model or email service enabled.",
  );
} finally {
  await db.close();
}
