import express from "express";
import multer from "multer";
import { resolve } from "node:path";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { hashToken, optionalAuth } from "./auth.js";
import { AppError, fail } from "./errors.js";

export function requireServiceKey(key) {
  if (!key) throw new Error("An internal service key is required.");
  const expected = Buffer.from(key);
  return (req, _res, next) => {
    const actual = Buffer.from(req.get("x-api-key") || "");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      return next(
        new AppError(401, "INVALID_SERVICE_KEY", "A valid internal service key is required."),
      );
    next();
  };
}

export function rateLimit(db, name, limit, windowMs) {
  return async (req, res, next) => {
    const now = Date.now();
    const key = name + ":" + hashToken(req.ip || "unknown");
    const row = await db
      .prepare(
        `INSERT INTO rate_limits(key,count,reset_at) VALUES (?,1,?)
      ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.reset_at<=? THEN 1 ELSE rate_limits.count+1 END,
      reset_at=CASE WHEN rate_limits.reset_at<=? THEN excluded.reset_at ELSE rate_limits.reset_at END RETURNING count,reset_at`,
      )
      .get(key, now + windowMs, now, now);
    if (row.count > limit) {
      res.set("Retry-After", String(Math.max(1, Math.ceil((Number(row.reset_at) - now) / 1000))));
      return next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again later."));
    }
    if (row.count === 1) await db.prepare("DELETE FROM rate_limits WHERE reset_at<?").run(now);
    next();
  };
}
export function pagination(query) {
  const read = (value, fallback, max) => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d{1,7}$/.test(value) || Number(value) > max) {
      fail(400, "INVALID_PAGINATION", "Pagination parameters are out of range.");
    }
    return Number(value);
  };
  const limit = read(query.limit, 25, 100);
  if (limit < 1) fail(400, "INVALID_PAGINATION", "limit must be at least 1.");
  return [limit, read(query.offset, 0, 1000000)];
}
export function httpApp({
  origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
  ],
  trustProxy = false,
  internalKey,
} = {}) {
  const app = express();
  if (internalKey !== undefined) {
    const guard = requireServiceKey(internalKey);
    app.use((req, res, next) =>
      req.method === "GET" &&
      (req.path === "/health" ||
        req.path === "/openapi.yaml" ||
        req.path === "/openapi.json" ||
        req.path === "/docs" ||
        req.path.startsWith("/docs/"))
        ? next()
        : guard(req, res, next),
    );
  }
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy ? 1 : false);
  app.set("query parser", "simple");
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set({
      "X-Request-Id": req.requestId,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    });
    const origin = req.get("origin");
    if (origin) {
      if (!origins.includes(origin))
        return next(new AppError(403, "ORIGIN_DENIED", "This browser origin is not allowed."));
      res.set("Access-Control-Allow-Origin", origin);
      res.vary("Origin");
      res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Tracking-Token");
      res.set(
        "Access-Control-Allow-Methods",
        "GET, POST, PATCH, DELETE, OPTIONS",
      );
    }
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });
  return app;
}

export function apiMiddleware(app, db) {
  app.use("/api", rateLimit(db, "api", 300, 60000));
  app.use(express.json({ limit: "32kb" }));
  app.use(["/api", "/internal"], optionalAuth(db));
}

export function finishHttp(app, { logger = console, env = {} } = {}) {
  if (env.STATIC_DIR)
    app.use(
      express.static(resolve(env.STATIC_DIR), {
        dotfiles: "deny",
        index: "index.html",
      }),
    );
  app.use((_req, _res, next) => next(new AppError(404, "NOT_FOUND", "Endpoint not found.")));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    let status = error.status || 500;
    let code = error.code || "INTERNAL_ERROR";
    let message = error.message;
    if (error.type === "entity.parse.failed") {
      status = 400;
      code = "INVALID_JSON";
      message = "Malformed JSON body.";
    }
    if (error.type === "entity.too.large") {
      status = 413;
      code = "BODY_TOO_LARGE";
      message = "JSON body exceeds 32kb.";
    }
    if (error instanceof multer.MulterError) {
      status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      code = "INVALID_UPLOAD";
      message = "Upload one photo under 3 MB with no extra fields.";
    }
    if (status >= 500) {
      // Log no request bodies, tokens or email addresses.
      logger.error({
        requestId: req.requestId,
        error: error.name,
        code,
      });
      message =
        {
          BAD_GATEWAY: error.message,
          EXTERNAL_API_UNAVAILABLE: "Campus weather is temporarily unavailable.",
          SERVICE_UNAVAILABLE: "The requested service is temporarily unavailable. Try again later.",
          AI_UNAVAILABLE: "Groq is temporarily unavailable. Manual review is available.",
          AI_NOT_CONFIGURED: "AI is not configured. Manual review is available.",
          AI_UNGROUNDED_SUMMARY:
            "The draft did not match the feedback evidence. You can create a manual draft.",
        }[code] || "The request could not be completed.";
    }
    res.status(status).json({
      error: {
        code,
        message,
        requestId: req.requestId,
      },
    });
  });
  return app;
}
