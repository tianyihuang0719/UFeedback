import { join } from "node:path";
import { root, runNode } from "./run.mjs";
import { localDatabaseURL, localSecrets } from "./local-config.mjs";

const database = localDatabaseURL(await localSecrets());
runNode(["src/cli.js", "create-user", ...process.argv.slice(2)], {
  cwd: join(root, "backend"),
  env: { ...process.env, DATABASE_URL: database },
});
