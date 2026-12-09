import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { readFile } from "node:fs/promises";
import swagger from "swagger-ui-express";
import { httpApp, finishHttp } from "../src/http.js";
import { AppError } from "../src/errors.js";
import { serviceConfig } from "../src/services.js";
import { routes, spec } from "./routes.js";

export function createGateway(env = process.env) {
  const origins = (
    env.CORS_ORIGINS ||
    "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4000,http://localhost:4000"
  )
    .split(",")
    .map((value) => value.trim());
  const app = httpApp({ origins });
  const services = Object.fromEntries(
    ["feedback", "workflow", "ai"].map((name) => [name, serviceConfig(name, env)]),
  );
  async function health(name) {
    const { origin, key } = services[name];
    try {
      const answer = await fetch(origin + "/health", {
        headers: { "x-api-key": key },
        signal: AbortSignal.timeout(1500),
        redirect: "error",
      });
      if (answer.ok) return await answer.json();
    } catch {
      /* Report this service separately, including optional AI. */
    }
    return { service: name, status: "unavailable" };
  }
  app.get("/health", async (_req, res) => {
    const states = await Promise.all(Object.keys(services).map(health));
    const ready = states.every((item) => item.status === "ok");
    res
      .status(ready ? 200 : 503)
      .json({ service: "gateway", status: ready ? "ok" : "degraded", services: states });
  });
  app.get("/openapi.json", (_req, res) => res.json(spec));
  app.get("/openapi.yaml", async (_req, res) => {
    res.set("Content-Type", "application/yaml; charset=utf-8");
    res.send(await readFile(new URL("./openapi.yaml", import.meta.url), "utf8"));
  });
  app.use("/docs", swagger.serve, swagger.setup(spec));
  for (const [method, path, name] of routes) {
    const { key, origin } = services[name];
    app[method]("/api" + path, async (req, res) => {
      const target = new URL(origin + req.originalUrl);
      if (
        target.origin !== origin ||
        target.pathname !== req.originalUrl.split("?")[0] ||
        !target.pathname.startsWith("/api/")
      )
        throw new AppError(400, "INVALID_PATH", "Invalid API path.");
      const headers = new Headers({
        "x-api-key": key,
        "x-forwarded-for": req.ip,
        "accept-encoding": "identity",
      });
      for (const field of ["authorization", "content-type", "x-tracking-token"]) {
        const value = req.get(field);
        if (value) headers.set(field, value);
      }
      const aborted = new AbortController();
      res.on("close", () => aborted.abort());
      let response;
      try {
        response = await fetch(target, {
          method: req.method,
          headers,
          redirect: "error",
          signal: AbortSignal.any([
            aborted.signal,
            AbortSignal.timeout(name === "ai" ? 100000 : 20000),
          ]),
          ...(["GET", "HEAD"].includes(req.method) ? {} : { duplex: "half", body: req }),
        });
      } catch {
        throw new AppError(
          503,
          "SERVICE_UNAVAILABLE",
          "The requested service is temporarily unavailable.",
        );
      }
      res.status(response.status);
      for (const field of ["content-type", "retry-after", "cache-control"]) {
        if (response.headers.has(field)) res.set(field, response.headers.get(field));
      }
      if (method === "get" && path === "/meta" && response.ok && req.method !== "HEAD") {
        const meta = await response.json();
        meta.features.aiTriage = (await health("ai")).configured === true;
        return res.json(meta);
      }
      if (!response.body) return res.end();
      await pipeline(Readable.fromWeb(response.body), res);
    });
  }
  return finishHttp(app);
}
