import { mkdir, writeFile, readFile, stat } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { DATA_TABLES, importRows } from "./legacy-import.js";
import { createStorage } from "./storage.js";
const digest = (buffer) => createHash("sha256").update(buffer).digest("hex");
export async function createSnapshot(
  db,
  destination,
  uploadDirectory = "./data/uploads",
  env = process.env,
) {
  const folder = resolve(destination);
  await mkdir(dirname(folder), { recursive: true, mode: 0o700 });
  try {
    await mkdir(folder, { mode: 0o700 });
  } catch (error) {
    if (error.code === "EEXIST")
      throw new Error(
        "Existing files are never overwritten; choose a new snapshot directory.",
      );
    throw error;
  }
  const data = await db.transaction(async () => {
    const value = {};
    for (const table of DATA_TABLES)
      value[table] = await db.prepare(`SELECT * FROM ${table}`).all();
    return value;
  });
  const bytes = Buffer.from(JSON.stringify(data));
  await writeFile(join(folder, "data.json"), bytes, { mode: 0o600 });
  await mkdir(join(folder, "uploads"));
  const storage = createStorage(env, uploadDirectory);
  const files = { "data.json": digest(bytes) };
  for (const photo of data.photos) {
    const buffer = await storage.read(photo.file_key);
    if (buffer.length !== photo.bytes) throw new Error("Photo size mismatch.");
    await writeFile(join(folder, "uploads", photo.file_key), buffer, {
      mode: 0o600,
    });
    files[`uploads/${photo.file_key}`] = digest(buffer);
  }
  await writeFile(
    join(folder, "manifest.json"),
    JSON.stringify(
      {
        version: 2,
        createdAt: new Date().toISOString(),
        photoCount: data.photos.length,
        files,
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  return { directory: folder, photos: data.photos.length };
}
export async function verifySnapshot(destination) {
  const folder = resolve(destination);
  const manifest = JSON.parse(
    await readFile(join(folder, "manifest.json"), "utf8"),
  );
  if (manifest.version !== 2 || !manifest.files?.["data.json"])
    throw new Error("Unsupported snapshot.");
  for (const [name, hash] of Object.entries(manifest.files)) {
    if (name !== "data.json" && !/^uploads\/[a-f0-9-]{36}\.webp$/.test(name))
      throw new Error("Invalid snapshot path.");
    if (digest(await readFile(join(folder, name))) !== hash)
      throw new Error("Snapshot checksum mismatch.");
  }
  const data = JSON.parse(await readFile(join(folder, "data.json"), "utf8"));
  if (!Array.isArray(data.photos) || data.photos.length !== manifest.photoCount)
    throw new Error("Photo manifest mismatch.");
  for (const photo of data.photos) {
    if (
      !/^([a-f0-9-]{36})\.webp$/.test(photo.file_key) ||
      !manifest.files[`uploads/${photo.file_key}`] ||
      (await stat(join(folder, "uploads", photo.file_key))).size !== photo.bytes
    )
      throw new Error("Snapshot photo missing or damaged.");
  }
  return { photos: data.photos.length, integrity: "ok" };
}
export async function restoreSnapshot(db, destination, storage) {
  await verifySnapshot(destination);
  const folder = resolve(destination),
    data = JSON.parse(await readFile(join(folder, "data.json"), "utf8"));
  const uploaded = [];
  try {
    // A collision fails rather than replacing an existing private object.
    for (const photo of data.photos) {
      await storage.put(
        photo.file_key,
        await readFile(join(folder, "uploads", photo.file_key)),
      );
      uploaded.push(photo.file_key);
    }
    return await importRows(db, data);
  } catch (error) {
    for (const key of uploaded) await storage.remove(key).catch(() => {});
    throw error;
  }
}
