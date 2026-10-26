import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { requireNode24, root, runNode, runNpm } from "./run.mjs";

try {
  requireNode24();
  runNpm(["ci", "--prefix", "backend", "--no-fund", "--no-audit"]);
  runNpm(["ci", "--prefix", "frontend", "--no-fund", "--no-audit"]);
  for (const folder of ["backend", "frontend"]) {
    const target = join(root, folder, ".env");
    if (!existsSync(target)) copyFileSync(`${target}.example`, target);
  }
  runNode(["--env-file-if-exists=.env", "src/cli.js", "seed"], {
    cwd: join(root, "backend"),
  });
  console.log(
    "\nSetup complete. Run npm run dev. Each developer creates their own local staff account.",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
