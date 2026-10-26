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
  issueRecoveryCode,
  recoverAccount,
  rotateRecoveryCode,
  hashToken,
} from "./auth.js";
import {
  AppError,
  CATEGORIES,
  fail,
  fields,
  choice,
  text,
  DEPARTMENTS,
} from "./errors.js";
import { transaction } from "./db.js";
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

import { createStorage } from "./storage.js";
function rateLimit(db, name, limit, windowMs) {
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
      res.set(
        "Retry-After",
        String(Math.max(1, Math.ceil((Number(row.reset_at) - now) / 1000))),
      );
      return next(
        new AppError(
          429,
          "RATE_LIMITED",
          "Too many requests. Please try again later.",
        ),
      );
    }
    if (row.count === 1)
      await db.prepare("DELETE FROM rate_limits WHERE reset_at<?").run(now);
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
} = {}) {
  const app = express();
  const dailyLimit = Number(env.AI_DAILY_TASK_LIMIT || 50);
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 10000)
    throw new Error(
      "AI_DAILY_TASK_LIMIT must be an integer between 1 and 10000.",
    );
  const ai = createAIService(db, {
    provider:
      aiProvider ||
      createAIProvider({
        env,
      }),
    dailyLimit,
  });

  const photos = createPhotoStore(
    db,
    photoDirectory || env.UPLOAD_DIR || "./data/uploads",
    createStorage(env, photoDirectory || env.UPLOAD_DIR || "./data/uploads"),
  );
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 3 * 1024 * 1024,
      files: 1,
      fields: 0,
      parts: 1,
    },
  }).single("photo");
  app.locals.services = {
    ai,
  };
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
  app.get("/health", async (_req, res) => {
    await db.prepare("SELECT 1").get();
    res.json({
      status: "ok",
      service: "ufeedback-backend",
      ai: ai.enabled ? "configured" : "not_connected",
    });
  });
  app.use("/api", rateLimit(db, "api", 300, 60000));
  app.use(
    express.json({
      limit: "32kb",
    }),
  );
  app.use("/api", optionalAuth(db));
  const authLimiter = rateLimit(db, "auth", authLimit, 15 * 60000);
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
        authentication: "username_password",
        aiTriage: ai.enabled,
        email: false,
        emailMode: "off",
        photos: true,
        duplicateDetection: true,
        oidc: false,
        oidcLabel: null,
        weeklyScheduler: false,
      },
    }),
  );
  app.get("/api/schools", async (_req, res) =>
    res.json({
      items: await db
        .prepare("SELECT id,name FROM schools WHERE active=1 ORDER BY name")
        .all(),
    }),
  );
  app.get("/api/locations/:id", async (req, res) => {
    const location = await db
      .prepare(
        `SELECT id,name,building,school_id AS "schoolId" FROM locations WHERE id=? AND active=1`,
      )
      .get(req.params.id);
    if (!location) fail(404, "NOT_FOUND", "Location not found.");
    res.json(location);
  });
  app.get("/api/locations", async (req, res) =>
    res.json({
      items: await listLocations(
        db,
        req.user?.schoolId || req.query.schoolId || "uw-tacoma",
      ),
    }),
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
  app.get("/api/similar", async (req, res) =>
    res.json({
      items: await similarIssues(db, req.query),
    }),
  );
  app.post("/api/auth/register", authLimiter, async (req, res) => {
    const result = await transaction(db, async () => {
      const user = await createUser(db, req.body);
      return {
        user,
        recoveryCode: await issueRecoveryCode(db, user.id),
        ...(await createSession(db, user.id, sessionHours)),
      };
    });
    res.status(201).json(result);
  });
  app.post("/api/auth/login", authLimiter, async (req, res) =>
    res.json(await login(db, req.body, sessionHours)),
  );
  app.get("/api/auth/me", requireUser, (req, res) =>
    res.json({
      user: req.user,
    }),
  );
  app.post("/api/auth/logout", requireUser, async (req, res) => {
    await db
      .prepare("DELETE FROM sessions WHERE token_hash = ?")
      .run(req.sessionHash);
    res.sendStatus(204);
  });
  app.post("/api/auth/recover", authLimiter, async (req, res) =>
    res.json(await recoverAccount(db, req.body)),
  );
  app.post(
    "/api/auth/recovery-code",
    authLimiter,
    requireUser,
    async (req, res) =>
      res.json(await rotateRecoveryCode(db, req.user, req.body)),
  );
  app.post(
    "/api/reports",
    rateLimit(db, "reports", 60, 3600000),
    async (req, res) => {
      if (req.body?.emailUpdates)
        fail(
          400,
          "EMAIL_DISABLED",
          "Follow updates in My reports or with your tracking code.",
        );
      const result = await createReport(db, req.body, req.user);
      if (ai.enabled && !req.body.issueId) {
        await db
          .prepare("UPDATE issues SET triage_reason=? WHERE id=?")
          .run("Awaiting AI-assisted review.", result.issue.id);
        result.issue.triageReason = "Awaiting AI-assisted review.";
      }
      await ai.enqueue(result.report.id);
      res.status(201).json(result);
    },
  );
  app.get("/api/my/reports", requireUser, async (req, res) =>
    res.json(await listMyReports(db, req.user, ...pagination(req.query))),
  );
  app.get("/api/reports/:reportId", async (req, res) => {
    const result = await trackReport(
      db,
      req.params.reportId,
      req.user,
      req.get("x-tracking-token"),
    );
    res.json({
      ...result,
      automation: await ai.status(req.params.reportId),
    });
  });
  app.get("/api/reports/:id/photos", async (req, res) =>
    res.json({
      items: await photos.list(
        req.params.id,
        req.user,
        req.get("x-tracking-token"),
      ),
    }),
  );
  app.post(
    "/api/reports/:id/photos",
    async (req, _res, next) => {
      await authorizeReport(
        db,
        req.params.id,
        req.user,
        req.get("x-tracking-token"),
      );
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
  app.get("/api/photos/:id", async (req, res) =>
    res
      .type("image/webp")
      .send(
        await photos.read(req.params.id, req.user, req.get("x-tracking-token")),
      ),
  );
  app.post("/api/admin/roles", requireStaff, async (req, res) => {
    if (req.user.role !== "admin")
      fail(403, "FORBIDDEN", "Administrator access is required.");
    fields(req.body, ["username", "role", "department"], ["username", "role"]);
    const username = text(req.body.username, "username", {
      max: 40,
    }).toLowerCase();
    const role = choice(req.body.role, "role", ["student", "staff"]);
    const department =
      role === "staff"
        ? choice(req.body.department, "department", DEPARTMENTS)
        : null;
    await transaction(db, async () => {
      const target = await db
        .prepare(
          "SELECT id,role FROM users WHERE lower(username)=? AND school_id=?",
        )
        .get(username, req.user.schoolId);
      if (!target) fail(404, "NOT_FOUND", "Account not found in your school.");
      if (target.role === "admin")
        fail(
          403,
          "FORBIDDEN",
          "Administrator accounts are managed through the setup command.",
        );
      await db
        .prepare("UPDATE users SET role=?,department=? WHERE id=?")
        .run(role, department, target.id);
      await db
        .prepare("UPDATE issues SET assignee_id=NULL WHERE assignee_id=?")
        .run(target.id);
      await db.prepare("DELETE FROM sessions WHERE user_id=?").run(target.id);
    });
    res.json({ updated: true });
  });
  app.use("/api/staff", requireStaff);
  app.get("/api/staff/users", async (req, res) =>
    res.json({
      items: await listStaff(db, req.user),
    }),
  );
  app.get("/api/staff/issues", async (req, res) =>
    res.json(
      await listIssues(db, req.user, req.query, ...pagination(req.query)),
    ),
  );
  app.get("/api/staff/issues/:id", async (req, res) =>
    res.json(await issueDetail(db, req.params.id, req.user)),
  );
  app.patch("/api/staff/issues/:id", async (req, res) =>
    res.json(await patchIssue(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/status", async (req, res) =>
    res.json(await changeStatus(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/updates", async (req, res) =>
    res
      .status(201)
      .json(await addUpdate(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/reports/:id/triage", async (req, res) =>
    res.json(await triageReport(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/reports/:id/ai", async (req, res) =>
    res.json(await ai.run(req.params.id, req.user)),
  );
  app.post("/api/staff/issues/:id/merge", async (req, res) =>
    res.json(await mergeIssues(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/tickets", async (req, res) => {
    const result = await createTicket(db, req.params.id, req.body, req.user);
    res.status(result.created ? 201 : 200).json(result);
  });
  app.post("/api/staff/tickets/:id/cancel", async (req, res) =>
    res.json(await cancelTicket(db, req.params.id, req.body, req.user)),
  );
  app.get("/api/staff/stats", async (req, res) =>
    res.json(await getFeedbackStats(db, req.user, req.query)),
  );
  app.get("/api/staff/summaries", async (req, res) =>
    res.json(await listSummaries(db, req.user, ...pagination(req.query))),
  );
  app.post("/api/staff/summaries", async (req, res) =>
    res.status(201).json(await createSummary(db, req.user, req.body)),
  );
  app.post("/api/staff/summaries/:id/publish", async (req, res) =>
    res.json(await publishSummary(db, req.user, req.params.id)),
  );
  app.post("/api/staff/summaries/generate", async (req, res) =>
    res.status(201).json(await ai.summary(req.user, req.body || {})),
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
      message = "Upload one photo under 3 MB with no extra fields.";
    }
    if (status >= 500) {
      // Log no request bodies, tokens or email addresses.
      logger.error({
        requestId: req.requestId,
        error: error.name,
        code,
      });
      message = "The request could not be completed.";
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
