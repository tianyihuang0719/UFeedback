import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import { resolve, join } from "node:path";
import { AppError } from "./errors.js";
export function createStorage(
  env = {},
  directory = "./data/uploads",
  fetcher = fetch,
) {
  function valid(key) {
    if (!/^[a-f0-9-]{36}\.webp$/.test(key))
      throw new Error("Invalid storage key.");
    return key;
  }
  if (env.STORAGE_PROVIDER !== "supabase") {
    if (env.VERCEL)
      throw new Error("Vercel requires private Supabase storage.");
    const folder = resolve(directory);
    return {
      async put(key, buffer) {
        await mkdir(folder, { recursive: true });
        await writeFile(join(folder, valid(key)), buffer, {
          flag: "wx",
          mode: 0o600,
        });
      },
      read: (key) => readFile(join(folder, valid(key))),
      remove: (key) => unlink(join(folder, valid(key))),
    };
  }
  const url = new URL(env.SUPABASE_URL);
  if (url.protocol !== "https:")
    throw new Error("Supabase storage requires HTTPS.");
  const bucket = env.SUPABASE_STORAGE_BUCKET || "feedback-photos";
  if (!/^[a-z0-9-]{1,63}$/.test(bucket) || !env.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error("Configure a private bucket and server-only storage key.");
  async function request(method, key, body) {
    valid(key);
    const remove = method === "DELETE";
    const response = await fetcher(
      `${url.origin}/storage/v1/object/${bucket}${remove ? "" : "/" + key}`,
      {
        method,
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          ...(remove
            ? { "Content-Type": "application/json" }
            : body
              ? { "Content-Type": "image/webp", "x-upsert": "false" }
              : {}),
        },
        body: remove ? JSON.stringify({ prefixes: [key] }) : body,
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok)
      throw new AppError(
        503,
        "STORAGE_UNAVAILABLE",
        "Photo storage is temporarily unavailable.",
      );
    return response;
  }
  return {
    put: (key, buffer) => request("POST", key, buffer),
    async read(key) {
      return Buffer.from(await (await request("GET", key)).arrayBuffer());
    },
    remove: (key) => request("DELETE", key),
  };
}
