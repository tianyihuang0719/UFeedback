import { openDatabase } from "./db.js";
import { createSnapshot, verifySnapshot, restoreSnapshot } from "./backup.js";
import { createStorage } from "./storage.js";
const [command, destination] = process.argv.slice(2);
try {
  if (command === "verify") {
    if (!destination) throw new Error("Provide the snapshot directory.");
    console.log(await verifySnapshot(destination));
  } else if (command === "backup" || command === "restore") {
    if (command === "restore" && !destination)
      throw new Error(
        "Provide a verified snapshot directory; target must be empty.",
      );
    const db = await openDatabase();
    try {
      console.log(
        command === "backup"
          ? await createSnapshot(
              db,
              destination ||
                `./data/backups/${new Date().toISOString().replaceAll(":", "-")}`,
              process.env.UPLOAD_DIR,
            )
          : await restoreSnapshot(
              db,
              destination,
              createStorage(process.env, process.env.UPLOAD_DIR),
            ),
      );
    } finally {
      await db.close();
    }
  } else throw new Error("Choose backup, verify or restore.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
