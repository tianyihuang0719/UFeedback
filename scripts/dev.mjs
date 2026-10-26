import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { requireNode24, root } from "./run.mjs";

requireNode24();
for (const folder of ["backend", "frontend"]) {
  if (!existsSync(join(root, folder, "node_modules")))
    throw new Error("Run npm run setup first.");
}
const children = [
  spawn(process.execPath, ["--env-file-if-exists=.env", "src/server.js"], {
    cwd: join(root, "backend"),
    stdio: "inherit",
    windowsHide: true,
  }),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js"], {
    cwd: join(root, "frontend"),
    stdio: "inherit",
    windowsHide: true,
  }),
];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) if (child.exitCode === null) child.kill();
}
for (const child of children) {
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code, signal) => {
    if (!stopping) stop(signal ? 1 : (code ?? 1));
  });
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
