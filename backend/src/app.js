import { createAIService } from "./ai/service.js";
import { createAIProvider } from "./ai/provider.js";
import { httpApp, apiMiddleware, finishHttp } from "./http.js";
import { feedbackRoutes } from "../feedback-service/routes.js";
import { staffRoutes } from "../feedback-service/staff-routes.js";
import { workflowRoutes } from "../workflow-service/routes.js";

// Combined entry used by the current Vercel release and legacy local callers.
export function createApp(options = {}) {
  const { db, env = process.env, aiProvider } = options;
  const app = httpApp(options);
  const ai = createAIService(db, {
    provider: aiProvider || createAIProvider({ env }),
    dailyLimit: Number(env.AI_DAILY_TASK_LIMIT || 50),
  });
  app.locals.services = { ai };
  app.get("/health", async (_req, res) => {
    await db.prepare("SELECT 1").get();
    res.json({
      status: "ok",
      service: "ufeedback-backend",
      ai: ai.enabled ? "configured" : "not_connected",
    });
  });
  apiMiddleware(app, db);
  feedbackRoutes(app, { ...options, ai });
  staffRoutes(app, db);
  workflowRoutes(app, db);
  app.post("/api/staff/reports/:id/ai", async (req, res) =>
    res.json(await ai.run(req.params.id, req.user)),
  );
  app.post("/api/staff/summaries/generate", async (req, res) =>
    res.status(201).json(await ai.summary(req.user, req.body || {})),
  );
  return finishHttp(app, options);
}
