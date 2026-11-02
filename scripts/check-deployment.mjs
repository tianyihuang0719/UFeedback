import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { nodeFileTrace } from "../backend/node_modules/@vercel/nft/out/index.js";
import { createRequire } from "node:module";
const sharp = createRequire(new URL("../backend/package.json", import.meta.url))("sharp");
const config = JSON.parse(
  await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
);
assert.equal(config.outputDirectory, "frontend/dist");
assert.ok(config.rewrites.some((x) => x.source === "/api/:path*"));
assert.ok(config.functions["api/index.js"].maxDuration <= 60);
assert.equal(config.crons, undefined);
const entry = await readFile(
  new URL("../api/index.js", import.meta.url),
  "utf8",
);
assert.match(entry, /AI_ENABLED:\s*"0"/);
assert.match(entry, /migrate:\s*false/);
const { fileList, warnings } = await nodeFileTrace(["api/index.js"], {
  base: resolve("."),
  processCwd: resolve("."),
});
const exclude =
  /^(?:backend\/(?:data|test|fixtures)\/|backend\/node_modules\/@electric-sql\/|tmp\/|docs\/)/;
const included = [...fileList]
  .map((x) => x.replaceAll("\\", "/"))
  .filter((x) => !exclude.test(x));
assert.ok(
  included.some((x) => x.includes("/pg/")),
  "pg driver missing from deployment",
);
assert.ok(
  included.some((x) => x.includes("/sharp/")),
  "image processing missing from deployment",
);
assert.ok(included.includes("backend/certs/supabase-ca-2021.crt"), "Supabase verification certificate missing from deployment");
assert.ok(
  !included.some((x) =>
    /(?:^|\/)\.env(?:\.|$)|\.sqlite$|^backend\/data\//.test(x),
  ),
  "Private runtime data must never be bundled",
);
let bytes = 0;
for (const file of included) bytes += (await stat(file)).size;
assert.ok(
  bytes < 250 * 1024 * 1024,
  "Deployment function exceeds Vercel uncompressed size limit",
);
// Optional dependencies may target other platforms. Unexpected unresolved application imports fail.
const serious = [...warnings].filter(
  (x) =>
    !/^Failed to resolve dependency "(?:@img\/|@electric-sql\/|pg-native|supports-color|cloudflare:)/.test(
      x.message,
    ) &&
    !/^Failed to parse .*\/node_modules\/@img\/sharp-libvips-[^/]+\/lib\/libvips-cpp\.(?:so\.[\d.]+|[\d.]+\.dylib) as (?:script|module):/.test(x.message),
);
if (serious.length)
  throw new Error(serious.map((x) => x.message.split("\n")[0]).join("\n"));
// nft also inspects libvips' native shared library as JavaScript on Linux (.so) and macOS (.dylib).
// Keep that binary in the bundle and verify the installed native decoder works.
const probe = await sharp({ create: { width: 1, height: 1, channels: 3, background: "white" } }).webp().toBuffer();
assert.equal((await sharp(probe).metadata()).format, "webp");
console.log(
  `Deployment dependency trace: ${included.length} files, ${(bytes / 1024 / 1024).toFixed(1)} MiB; private local data excluded. Cloud runtime still requires live verification.`,
);
