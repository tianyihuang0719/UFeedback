import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));

export function runNode(args, options = {}) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `Command failed with exit code ${result.status ?? "unknown"}.`,
    );
}

export function runNpm(args, options = {}) {
  const cli = process.env.npm_execpath;
  if (!cli) throw new Error("Please run this script through npm run.");
  runNode([cli, ...args], options);
}

export function requireNode24() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major !== 24 || minor < 14)
    throw new Error("Use Node.js 24.14+ (24.x); recommended version: .nvmrc.");
}
