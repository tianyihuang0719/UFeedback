import { emitKeypressEvents } from "node:readline";
import { openDatabase, seedLocations } from "./db.js";
import { createUser } from "./auth.js";
import { existsSync, writeFileSync, mkdirSync } from "node:fs";
import { importSQLite } from "./legacy-import.js";
function passwordPrompt() {
  if (!process.stdin.isTTY)
    throw new Error(
      "Set BOOTSTRAP_PASSWORD when running without an interactive terminal.",
    );
  return new Promise((resolve, reject) => {
    let password = "";
    process.stdout.write("Password (12+ characters, hidden): ");
    emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    const finish = () => {
      process.stdin.off("keypress", onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
    };
    const onKey = (character, key = {}) => {
      if (key.ctrl && key.name === "c") {
        finish();
        reject(new Error("Cancelled."));
      } else if (key.name === "return" || key.name === "enter") {
        finish();
        resolve(password);
      } else if (key.name === "backspace") password = password.slice(0, -1);
      else if (character && !key.ctrl && !key.meta && character !== "\u001b")
        password += character;
    };
    process.stdin.on("keypress", onKey);
  });
}
const db = await openDatabase();
try {
  const command = process.argv[2];
  if (command === "seed") {
    const source = process.env.DATABASE_PATH || "./data/ufeedback.sqlite";
    if (
      !process.env.DATABASE_URL &&
      existsSync(source) &&
      !(await db.prepare("SELECT COUNT(*) AS n FROM users").get()).n &&
      !(await db.prepare("SELECT COUNT(*) AS n FROM reports").get()).n
    ) {
      const imported = await importSQLite(db, source);
      mkdirSync("./data", { recursive: true });
      writeFileSync(
        "./data/legacy-accounts.json",
        JSON.stringify(imported.users, null, 2),
        { mode: 0o600 },
      );
      console.log(
        `Preserved ${imported.reportCount} legacy reports. Username mapping: data/legacy-accounts.json. SQLite source unchanged.`,
      );
    }
    const count = await seedLocations(db);
    console.log(
      `Initialized ${count} demo locations. No demo users or passwords were created.`,
    );
  } else if (command === "create-user") {
    const args = process.argv.slice(3);
    const options = {};
    const allowed = ["username", "school", "name", "role", "department"];
    for (let i = 0; i < args.length; i += 2) {
      const key = args[i]?.replace(/^--/, "");
      if (
        !args[i]?.startsWith("--") ||
        !allowed.includes(key) ||
        !args[i + 1] ||
        Object.hasOwn(options, key)
      ) {
        throw new Error(
          "Usage: npm run create-user -- --username <username> --school <school-id> --name <name> --role staff --department facilities",
        );
      }
      options[key] = args[i + 1];
    }
    const password = process.env.BOOTSTRAP_PASSWORD || (await passwordPrompt());
    const user = await createUser(
      db,
      {
        username: options.username,
        schoolId: options.school || "uw-tacoma",
        displayName: options.name,
        role: options.role || "staff",
        department: options.department,
        password,
      },
      {
        privileged: true,
      },
    );
    console.log(`Created ${user.role} account: ${user.username}`);
  } else {
    throw new Error("Choose: seed or create-user. See README.md for usage.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.close();
}
