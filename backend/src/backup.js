import { backup, DatabaseSync } from "node:sqlite";
import {
  mkdirSync,
  copyFileSync,
  writeFileSync,
  existsSync,
  readFileSync,
  statSync,
} from "node:fs";
import { resolve, join, basename } from "node:path";

export async function createSnapshot(
  db,
  destination,
  uploadDirectory = "./data/uploads",
) {
  const folder = resolve(destination);
  if (existsSync(folder))
    throw new Error(
      "Choose a new snapshot directory; existing files are never overwritten.",
    );
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, "ufeedback.sqlite");
  await backup(db, file);
  const snapshot = new DatabaseSync(file, { readOnly: true });
  try {
    const photos = snapshot
      .prepare("SELECT id,file_key,bytes FROM photos")
      .all();
    mkdirSync(join(folder, "uploads"));
    for (const photo of photos) {
      if (basename(photo.file_key) !== photo.file_key)
        throw new Error("Invalid stored photo key.");
      copyFileSync(
        join(resolve(uploadDirectory), photo.file_key),
        join(folder, "uploads", photo.file_key),
      );
    }
    writeFileSync(
      join(folder, "manifest.json"),
      JSON.stringify(
        {
          version: 1,
          createdAt: new Date().toISOString(),
          database: "ufeedback.sqlite",
          photoCount: photos.length,
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
    return { directory: folder, photos: photos.length };
  } finally {
    snapshot.close();
  }
}

export function verifySnapshot(destination) {
  const folder = resolve(destination);
  const manifest = JSON.parse(
    readFileSync(join(folder, "manifest.json"), "utf8"),
  );
  if (manifest.version !== 1 || manifest.database !== "ufeedback.sqlite")
    throw new Error("Unsupported snapshot.");
  const db = new DatabaseSync(join(folder, "ufeedback.sqlite"), {
    readOnly: true,
  });
  try {
    if (Object.values(db.prepare("PRAGMA integrity_check").get())[0] !== "ok")
      throw new Error("Database integrity check failed.");
    const photos = db.prepare("SELECT file_key,bytes FROM photos").all();
    if (photos.length !== manifest.photoCount)
      throw new Error("Photo manifest mismatch.");
    for (const photo of photos)
      if (
        basename(photo.file_key) !== photo.file_key ||
        statSync(join(folder, "uploads", photo.file_key)).size !== photo.bytes
      )
        throw new Error("Snapshot photo missing or damaged.");
    return { photos: photos.length, integrity: "ok" };
  } finally {
    db.close();
  }
}
