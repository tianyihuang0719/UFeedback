import { AppError } from "./errors.js";

export const ports = { gateway: 4000, feedback: 4001, workflow: 4002, ai: 4003 };

export function serviceConfig(name, env = process.env) {
  const prefix = name.toUpperCase();
  const key = env[prefix + "_SERVICE_KEY"];
  if (!key) throw new Error(prefix + "_SERVICE_KEY is missing. Run npm run install-all.");
  const url = new URL(env[prefix + "_SERVICE_URL"] || "http://127.0.0.1:" + ports[name]);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error(prefix + "_SERVICE_URL must be an HTTP(S) origin.");
  return { key, origin: url.origin };
}

export async function callService(
  target,
  path,
  { authorization, forwardedFor, body, method = body === undefined ? "GET" : "POST" } = {},
) {
  let response;
  try {
    response = await fetch(target.origin + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        "x-api-key": target.key,
        ...(authorization ? { authorization } : {}),
        ...(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AppError(
      503,
      "SERVICE_UNAVAILABLE",
      "A required service is temporarily unavailable.",
    );
  }
  const raw = await response.text();
  let data = {};
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new AppError(502, "SERVICE_ERROR", "A required service returned an invalid response.");
    }
  }
  if (!response.ok)
    throw new AppError(
      response.status,
      data.error?.code || "SERVICE_ERROR",
      data.error?.message || "The service request failed.",
    );
  return data;
}

export function remoteAuth(feedback) {
  return async (req, _res, next) => {
    const authorization = req.get("authorization");
    if (!authorization) return next();
    try {
      req.user = (
        await callService(feedback, "/api/auth/me", { authorization, forwardedFor: req.ip })
      ).user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function listen(app, name, close = async () => {}) {
  const port = Number(process.env.PORT || ports[name]);
  const server = app.listen(port, process.env.HOST || "127.0.0.1", () =>
    console.log(name + " listening on port " + port),
  );
  const stop = () => {
    server.close(async () => {
      await close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  process.on("message", (message) => {
    if (message === "shutdown") stop();
  });
  return server;
}
