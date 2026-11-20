import { requireNode24, runNode, runNpm } from "./run.mjs";

try {
  requireNode24();
  runNode(["scripts/check-contracts.mjs"]);
  runNpm(["--prefix", "backend", "test"]);
  runNpm(["--prefix", "frontend", "test"]);
  runNpm(["--prefix", "frontend", "run", "build"]);
  runNode(["scripts/check-deployment.mjs"]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
