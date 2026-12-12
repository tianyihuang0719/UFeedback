import multer from "multer";
import {
  createSession,
  createUser,
  login,
  requireStaff,
  requireUser,
  issueRecoveryCode,
  recoverAccount,
  rotateRecoveryCode,
} from "../src/auth.js";
import { CATEGORIES, fail, fields, choice, text, DEPARTMENTS } from "../src/errors.js";
import { transaction } from "../src/db.js";
import {
  archiveReport,
  createReport,
  listLocations,
  listMyReports,
  trackReport,
  updateReport,
} from "../src/domain.js";
import { getFeedbackStats } from "../src/stats.js";
import { createPhotoStore, authorizeReport, locationQR, similarIssues } from "../src/resources.js";
import { createStorage } from "../src/storage.js";
import { createWeatherService } from "../src/weather.js";
import { pagination, rateLimit } from "../src/http.js";

export function feedbackRoutes(
  app,
  { db, ai, sessionHours = 24, authLimit = 20, env = process.env, photoDirectory, weatherFetcher },
) {
  const getWeather = createWeatherService(db, { fetcher: weatherFetcher });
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
      items: await db.prepare("SELECT id,name FROM schools WHERE active=1 ORDER BY name").all(),
    }),
  );
  app.get("/api/weather", async (req, res) =>
    res.json(await getWeather(req.user?.schoolId || req.query.schoolId || "uw-tacoma")),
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
      items: await listLocations(db, req.user?.schoolId || req.query.schoolId || "uw-tacoma"),
    }),
  );
  app.get("/api/locations/:id/qr", async (req, res) =>
    res
      .type("image/svg+xml")
      .send(await locationQR(db, req.params.id, env.PUBLIC_APP_URL || "http://127.0.0.1:5173")),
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
    await db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(req.sessionHash);
    res.sendStatus(204);
  });
  app.post("/api/auth/recover", authLimiter, async (req, res) =>
    res.json(await recoverAccount(db, req.body)),
  );
  app.post("/api/auth/recovery-code", authLimiter, requireUser, async (req, res) =>
    res.json(await rotateRecoveryCode(db, req.user, req.body)),
  );
  app.post("/api/reports", rateLimit(db, "reports", 60, 3600000), async (req, res) => {
    if (req.body?.emailUpdates)
      fail(400, "EMAIL_DISABLED", "Follow updates in My reports or with your tracking code.");
    const result = await transaction(db, async () => {
      const saved = await createReport(db, req.body, req.user);
      if (ai.enabled && !req.body.issueId) {
        await db
          .prepare("UPDATE issues SET triage_reason=? WHERE id=?")
          .run("Awaiting AI-assisted review.", saved.issue.id);
        saved.issue.triageReason = "Awaiting AI-assisted review.";
      }
      return saved;
    });
    await ai.enqueue(result.report.id);
    res.status(201).json(result);
  });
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
  app.patch("/api/reports/:reportId", async (req, res) =>
    res.json({
      report: await updateReport(
        db,
        req.params.reportId,
        req.body,
        req.user,
        req.get("x-tracking-token"),
      ),
    }),
  );
  app.delete("/api/reports/:reportId", async (req, res) =>
    res.json({
      report: await archiveReport(
        db,
        req.params.reportId,
        req.user,
        req.get("x-tracking-token"),
      ),
    }),
  );
  app.get("/api/reports/:id/photos", async (req, res) =>
    res.json({
      items: await photos.list(req.params.id, req.user, req.get("x-tracking-token")),
    }),
  );
  app.post(
    "/api/reports/:id/photos",
    async (req, _res, next) => {
      await authorizeReport(db, req.params.id, req.user, req.get("x-tracking-token"));
      next();
    },
    upload,
    async (req, res) =>
      res
        .status(201)
        .json(await photos.add(req.params.id, req.file, req.user, req.get("x-tracking-token"))),
  );
  app.get("/api/photos/:id", async (req, res) =>
    res
      .type("image/webp")
      .send(await photos.read(req.params.id, req.user, req.get("x-tracking-token"))),
  );
  app.post("/api/admin/roles", requireStaff, async (req, res) => {
    if (req.user.role !== "admin") fail(403, "FORBIDDEN", "Administrator access is required.");
    fields(req.body, ["username", "role", "department"], ["username", "role"]);
    const username = text(req.body.username, "username", {
      max: 40,
    }).toLowerCase();
    const role = choice(req.body.role, "role", ["student", "staff"]);
    const department =
      role === "staff" ? choice(req.body.department, "department", DEPARTMENTS) : null;
    await transaction(db, async () => {
      const target = await db
        .prepare("SELECT id,role FROM users WHERE lower(username)=? AND school_id=?")
        .get(username, req.user.schoolId);
      if (!target) fail(404, "NOT_FOUND", "Account not found in your school.");
      if (target.role === "admin")
        fail(403, "FORBIDDEN", "Administrator accounts are managed through the setup command.");
      await db
        .prepare("UPDATE users SET role=?,department=? WHERE id=?")
        .run(role, department, target.id);
      await db.prepare("UPDATE issues SET assignee_id=NULL WHERE assignee_id=?").run(target.id);
      await db.prepare("DELETE FROM sessions WHERE user_id=?").run(target.id);
    });
    res.json({ updated: true });
  });
  app.get("/api/staff/stats", requireStaff, async (req, res) =>
    res.json(await getFeedbackStats(db, req.user, req.query)),
  );
}
