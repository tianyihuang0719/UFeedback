import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { load as loadYaml } from "js-yaml";
import { routes } from "../api-gateway/routes.js";
import { createGateway } from "../api-gateway/app.js";

const toOpenApiPath = (path) => "/api" + path.replace(/:(\w+)/g, "{$1}");

test("all hand-written OpenAPI YAML documents cover gateway and service routes", async () => {
  const gatewaySource = await readFile(
    new URL("../api-gateway/openapi.yaml", import.meta.url),
    "utf8",
  );
  const gatewayDoc = loadYaml(gatewaySource);
  assert.ok(gatewayDoc.paths["/health"]?.get);
  assert.ok(gatewayDoc.paths["/api/health"]?.get);
  for (const [method, path] of routes) {
    const openApiPath = toOpenApiPath(path);
    assert.ok(gatewayDoc.paths[openApiPath]?.[method], `${method} ${openApiPath}`);
  }
  const documented = Object.entries(gatewayDoc.paths)
    .filter(([path]) => path.startsWith("/api/"))
    .flatMap(([path, item]) =>
      Object.keys(item)
        .filter((key) => ["get", "post", "put", "patch", "delete"].includes(key))
        .map((method) => `${method} ${path}`),
    )
    .sort();
  const registered = [
    "get /api/health",
    ...routes.map(([method, path]) => `${method} ${toOpenApiPath(path)}`),
  ].sort();
  assert.deepEqual(documented, registered);

  for (const service of ["feedback-service", "workflow-service", "ai-service"]) {
    const raw = await readFile(new URL(`../${service}/openapi.yaml`, import.meta.url), "utf8");
    const doc = loadYaml(raw);
    assert.ok(doc.paths["/health"]?.get, `${service} /health`);
    assert.equal(doc.components?.securitySchemes?.serviceKey?.name, "x-api-key", service);
  }
});

test("gateway returns 502 BAD_GATEWAY when a downstream service is unreachable", async (t) => {
  const app = createGateway({
    FEEDBACK_SERVICE_KEY: "k1",
    FEEDBACK_SERVICE_URL: "http://127.0.0.1:1",
    WORKFLOW_SERVICE_KEY: "k2",
    WORKFLOW_SERVICE_URL: "http://127.0.0.1:1",
    AI_SERVICE_KEY: "k3",
    AI_SERVICE_URL: "http://127.0.0.1:1",
  });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const health = await fetch(base + "/api/health");
  assert.equal(health.status, 503);
  const healthBody = await health.json();
  assert.equal(healthBody.status, "degraded");

  const res = await fetch(base + "/api/schools");
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.equal(body.error.code, "BAD_GATEWAY");
  assert.match(body.error.message, /feedback service/);
});

test("each service's OpenAPI documents exactly the gateway routes it owns", async () => {
  const folders = { feedback: "feedback-service", workflow: "workflow-service", ai: "ai-service" };
  const docs = {};
  for (const [name, folder] of Object.entries(folders))
    docs[name] = loadYaml(await readFile(new URL(`../${folder}/openapi.yaml`, import.meta.url), "utf8"));
  for (const [method, path, owner] of routes) {
    const openApiPath = toOpenApiPath(path);
    for (const name of Object.keys(folders)) {
      const documented = Boolean(docs[name].paths[openApiPath]?.[method]);
      assert.equal(documented, name === owner, `${method} ${openApiPath} in ${name}`);
    }
  }
  for (const path of ["/internal/ai/reports/{id}/context", "/internal/ai/reports/{id}/apply"])
    assert.ok(docs.feedback.paths[path]?.post, path);
  assert.ok(docs.workflow.paths["/internal/jobs/{reportId}"]?.get);
  assert.ok(docs.workflow.paths["/internal/jobs/{reportId}"]?.put);
});
