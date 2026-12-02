import { runNpm, requireNode24 } from "./run.mjs";
import { aiSettings, localSecrets } from "./local-config.mjs";

requireNode24();
for (const directory of [".", "backend", "frontend"]) {
  runNpm(["ci", "--prefix", directory, "--no-fund", "--no-audit"]);
}
await localSecrets();
await aiSettings();
console.log("Installed frontend, gateway, three services and local PostgreSQL. Run npm start.");
