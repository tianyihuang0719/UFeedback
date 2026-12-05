import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { routes, spec } from "../api-gateway/routes.js";

test("the checked-in YAML OpenAPI document matches the gateway route registry", async () => {
  const source = await readFile(
    new URL("../api-gateway/openapi.yaml", import.meta.url),
    "utf8",
  );
  const document = JSON.parse(source);
  assert.deepEqual(document, spec);
  for (const [method, path] of routes) {
    const openApiPath = "/api" + path.replace(/:(\w+)/g, "{$1}");
    assert.ok(document.paths[openApiPath]?.[method], `${method} ${openApiPath}`);
  }
});
