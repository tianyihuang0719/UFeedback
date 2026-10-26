import express from "express";
import multer from "multer";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import {
  createSession,
  createUser,
  login,
  optionalAuth,
  requireStaff,
  requireUser,
} from "./auth.js";
import { AppError, CATEGORIES, fail } from "./errors.js";
import {
  addUpdate,
  cancelTicket,
  changeStatus,
  createReport,
  createTicket,
  issueDetail,
  listIssues,
  listLocations,
  listMyReports,
  listStaff,
  patchIssue,
  trackReport,
  triageReport,
} from "./domain.js";
import {
  createSummary,
  getFeedbackStats,
  listSummaries,
  publishSummary,
} from "./stats.js";
import {
  createPhotoStore,
  authorizeReport,
  locationQR,
  similarIssues,
  mergeIssues,
} from "./resources.js";
import { createAIService } from "./ai/service.js";
import { createAIProvider } from "./ai/provider.js";
import { createMailer } from "./mail.js";
import { createOIDC } from "./oidc.js";

function rateLimit(limit, windowMs) {
  const buckets = new Map();
  return (req, res, next) => {
    const timestamp = Date.now();
    if (buckets.size > 10000) {
      for (const [key, entry] of buckets)
        if (entry.reset <= timestamp) buckets.delete(key);
      if (buckets.size > 10000)
        return next(new AppError(503, "BUSY", "Please try again later."));
    }
    const key = req.ip;
    let bucket = buckets.get(key);
    if (!bucket || bucket.reset <= timestamp) {
      bucket = { count: 0, reset: timestamp + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count++;
    if (bucket.count > limit) {
      res.set(
        "Retry-After",
        String(Math.ceil((bucket.reset - timestamp) / 1000)),
      );
      return next(
        new AppError(
          429,
          "RATE_LIMITED",
          "Too many requests. Please try again later.",
        ),
      );
    }
    next();
  };
}

function pagination(query) {
  const read = (value, fallback, max) => {
    if (value === undefined) return fallback;
    if (
      typeof value !== "string" ||
      !/^\d{1,7}$/.test(value) ||
      Number(value) > max
    ) {
      fail(
        400,
        "INVALID_PAGINATION",
        "Pagination parameters are out of range.",
      );
    }
    return Number(value);
  };
  const limit = read(query.limit, 25, 100);
  if (limit < 1) fail(400, "INVALID_PAGINATION", "limit must be at least 1.");
  return [limit, read(query.offset, 0, 1000000)];
}

export function createApp({
  db,
  origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
  ],
  sessionHours = 24,
  trustProxy = false,
  logger = console,
  authLimit = 20,
  env = process.env,
  aiProvider,
  photoDirectory,
  mailTransport,
  oidcClient,
} = {}) {
  const app = express();
  const dailyLimit = Number(env.AI_DAILY_TASK_LIMIT || 50);
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 10000)
    throw new Error(
      "AI_DAILY_TASK_LIMIT must be an integer between 1 and 10000.",
    );
  const ai = createAIService(db, {
    provider: aiProvider || createAIProvider({ env }),
    dailyLimit,
  });
  const mailer = createMailer(db, { env, transport: mailTransport });
  const identity = createOIDC(db, { env, client: oidcClient });
  const photos = createPhotoStore(
    db,
    photoDirectory || env.UPLOAD_DIR || "./data/uploads",
  );
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
  }).single("photo");
  app.locals.services = { ai, mailer };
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
        return next(
          new AppError(
            403,
            "ORIGIN_DENIED",
            "This browser origin is not allowed.",
          ),
        );
      res.set("Access-Control-Allow-Origin", origin);
      res.vary("Origin");
      res.set(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Tracking-Token",
      );
      res.set("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
    }
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });
  app.get("/health", (_req, res) => {
    db.prepare("SELECT 1").get();
    res.json({
      status: "ok",
      service: "ufeedback-backend",
      ai: ai.enabled ? "configured" : "not_connected",
    });
  });
  app.use("/api", rateLimit(300, 60000));
  app.use(express.json({ limit: "32kb" }));
  app.use("/api", optionalAuth(db));
  const authLimiter = rateLimit(authLimit, 15 * 60000);

  app.get("/api/meta", (_req, res) =>
    res.json({
      categories: CATEGORIES,
      urgencies: ["low", "normal", "urgent"],
      statuses: ["open", "acknowledged", "resolved"],
      ratingScale: {
        min: 1,
        max: 5,
        minLabel: "Very poor",
        maxLabel: "Excellent",
      },
      features: {
        authentication: "local_accounts",
        aiTriage: ai.enabled,
        email: mailer.mode === "smtp_allowlist",
        emailMode: mailer.mode,
        photos: true,
        duplicateDetection: true,
        oidc: identity.enabled,
        oidcLabel: identity.label,
        weeklyScheduler:
          env.WEEKLY_SUMMARY_ENABLED === "1" &&
          ai.enabled &&
          Boolean(env.SCHEDULER_USER_EMAIL),
      },
    }),
  );
  app.get("/api/locations", (_req, res) =>
    res.json({ items: listLocations(db) }),
  );
  app.get("/api/locations/:id/qr", async (req, res) =>
    res
      .type("image/svg+xml")
      .send(
        await locationQR(
          db,
          req.params.id,
          env.PUBLIC_APP_URL || "http://127.0.0.1:5173",
        ),
      ),
  );
  app.get("/api/similar", (req, res) =>
    res.json({ items: similarIssues(db, req.query) }),
  );
  app.post("/api/auth/register", authLimiter, async (req, res) => {
    const user = await createUser(db, req.body);
    res.status(201).json({ user, ...createSession(db, user.id, sessionHours) });
  });
  app.post("/api/auth/login", authLimiter, async (req, res) =>
    res.json(await login(db, req.body, sessionHours)),
  );
  app.get("/api/auth/me", requireUser, (req, res) =>
    res.json({ user: req.user }),
  );
  app.post("/api/auth/logout", requireUser, (req, res) => {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(
      req.sessionHash,
    );
    res.sendStatus(204);
  });
  app.get("/api/auth/oidc/start", authLimiter, async (req, res) => {
    const result = await identity.start();
    res.set("Set-Cookie", result.cookie).redirect(result.url);
  });
  app.get("/api/auth/oidc/callback", authLimiter, async (req, res) => {
    const result = await identity.callback(req.query, req.get("cookie"));
    res.set("Set-Cookie", result.cookie).redirect(result.url);
  });
  app.post("/api/auth/oidc/exchange", authLimiter, (req, res) => {
    if (!req.body || Object.keys(req.body).some((key) => key !== "code"))
      fail(400, "INVALID_BODY", "A one-time code is required.");
    res.json(identity.exchange(req.body.code, sessionHours));
  });

  app.post("/api/reports", rateLimit(60, 3600000), (req, res) => {
    const result = createReport(db, req.body, req.user);
    if (ai.enabled && !req.body.issueId) {
      db.prepare("UPDATE issues SET triage_reason=? WHERE id=?").run(
        "Awaiting AI-assisted review.",
        result.issue.id,
      );
      result.issue.triageReason = "Awaiting AI-assisted review.";
    }
    ai.enqueue(result.report.id);
    res.status(201).json(result);
  });
  app.get("/api/my/reports", requireUser, (req, res) =>
    res.json(listMyReports(db, req.user, ...pagination(req.query))),
  );
  app.get("/api/reports/:reportId", (req, res) => {
    const result = trackReport(
      db,
      req.params.reportId,
      req.user,
      req.get("x-tracking-token"),
    );
    res.json({ ...result, automation: ai.status(req.params.reportId) });
  });
  app.get("/api/reports/:id/photos", (req, res) =>
    res.json({
      items: photos.list(req.params.id, req.user, req.get("x-tracking-token")),
    }),
  );
  app.post(
    "/api/reports/:id/photos",
    (req, _res, next) => {
      authorizeReport(db, req.params.id, req.user, req.get("x-tracking-token"));
      next();
    },
    upload,
    async (req, res) =>
      res
        .status(201)
        .json(
          await photos.add(
            req.params.id,
            req.file,
            req.user,
            req.get("x-tracking-token"),
          ),
        ),
  );
  app.get("/api/photos/:id", (req, res) =>
    res
      .type("image/webp")
      .send(photos.read(req.params.id, req.user, req.get("x-tracking-token"))),
  );

  app.use("/api/staff", requireStaff);
  app.get("/api/staff/users", (req, res) =>
    res.json({ items: listStaff(db, req.user) }),
  );
  app.get("/api/staff/issues", (req, res) =>
    res.json(listIssues(db, req.user, req.query, ...pagination(req.query))),
  );
  app.get("/api/staff/issues/:id", (req, res) =>
    res.json(issueDetail(db, req.params.id, req.user)),
  );
  app.patch("/api/staff/issues/:id", (req, res) =>
    res.json(patchIssue(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/status", (req, res) =>
    res.json(changeStatus(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/updates", (req, res) =>
    res.status(201).json(addUpdate(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/reports/:id/triage", (req, res) =>
    res.json(triageReport(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/reports/:id/ai", async (req, res) =>
    res.json(await ai.run(req.params.id, req.user)),
  );
  app.post("/api/staff/issues/:id/merge", (req, res) =>
    res.json(mergeIssues(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/tickets", (req, res) => {
    const result = createTicket(db, req.params.id, req.body, req.user);
    res.status(result.created ? 201 : 200).json(result);
  });
  app.post("/api/staff/tickets/:id/cancel", (req, res) =>
    res.json(cancelTicket(db, req.params.id, req.body, req.user)),
  );
  app.get("/api/staff/stats", (req, res) =>
    res.json(getFeedbackStats(db, req.user, req.query)),
  );
  app.get("/api/staff/summaries", (req, res) =>
    res.json(listSummaries(db, req.user, ...pagination(req.query))),
  );
  app.post("/api/staff/summaries", (req, res) =>
    res.status(201).json(createSummary(db, req.user, req.body)),
  );
  app.post("/api/staff/summaries/:id/publish", (req, res) =>
    res.json(publishSummary(db, req.user, req.params.id)),
  );
  app.post("/api/staff/summaries/generate", async (req, res) =>
    res.status(201).json(await ai.summary(req.user, req.body || {})),
  );
  app.get("/api/staff/notifications", (req, res) =>
    res.json({ mode: mailer.mode, items: mailer.list(req.user) }),
  );
  app.post("/api/staff/notifications/process", async (req, res) =>
    res.json(await mailer.flush(req.user)),
  );
  app.post("/api/staff/notifications/:id/retry", (req, res) =>
    res.json(mailer.retry(req.user, req.params.id)),
  );

  if (env.STATIC_DIR)
    app.use(
      express.static(resolve(env.STATIC_DIR), {
        dotfiles: "deny",
        index: "index.html",
      }),
    );

  app.use((_req, _res, next) =>
    next(new AppError(404, "NOT_FOUND", "Endpoint not found.")),
  );
  app.use((error, req, res, _next) => {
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
      message = "Upload one photo under 5 MB with no extra fields.";
    }
    if (status >= 500) {
      // Log no request bodies, tokens or email addresses.
      logger.error({ requestId: req.requestId, error: error.name, code });
      message = "The request could not be completed.";
    }
    res
      .status(status)
      .json({ error: { code, message, requestId: req.requestId } });
  });
  return app;
}
