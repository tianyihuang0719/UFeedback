import { readFileSync } from "node:fs";
import { load as loadYaml } from "js-yaml";
import swagger from "swagger-ui-express";

export function mountOpenApi(app, specUrl) {
  const raw = readFileSync(specUrl, "utf8");
  const spec = loadYaml(raw);
  app.get("/openapi.yaml", (_req, res) => {
    res.set("Content-Type", "application/yaml; charset=utf-8");
    res.send(raw);
  });
  app.get("/openapi.json", (_req, res) => res.json(spec));
  app.use("/docs", swagger.serve, swagger.setup(spec));
  return spec;
}
