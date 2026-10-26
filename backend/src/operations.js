import { openDatabase } from "./db.js";
import { createSnapshot, verifySnapshot } from "./backup.js";

const [command, destination] = process.argv.slice(2);
try {
  if (command === "verify") {
    if (!destination) throw new Error("Provide the snapshot directory.");
    console.log(verifySnapshot(destination));
  } else if (command === "backup") {
    const folder =
      destination ||
      `./data/backups/${new Date().toISOString().replaceAll(":", "-")}`;
    const db = openDatabase();
    try {
      console.log(await createSnapshot(db, folder, process.env.UPLOAD_DIR));
    } finally {
      db.close();
    }
  } else throw new Error("Choose backup or verify.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
