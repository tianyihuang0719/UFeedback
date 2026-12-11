import { openServiceDatabase } from "../src/db.js";
import { httpApp, apiMiddleware, finishHttp } from "../src/http.js";
import { reportRoutes } from "../src/ai/reports.js";
import { callService, serviceConfig, listen } from "../src/services.js";
import { mountOpenApi } from "../src/docs.js";
import { feedbackRoutes } from "./routes.js";
import { staffRoutes } from "./staff-routes.js";

const db = await openServiceDatabase();
const app = httpApp({ internalKey: serviceConfig("feedback").key, trustProxy: true });
const workflow = serviceConfig("workflow");
const enabled = process.env.AI_AVAILABLE === "1";
const jobPath = (id) => "/internal/jobs/" + encodeURIComponent(id);
const ai = {
  enabled,
  async status(id) {
    try {
      return (await callService(workflow, jobPath(id))).job;
    } catch {
      return null;
    }
  },
  async enqueue(id) {
    try {
      await callService(workflow, jobPath(id), { method: "PUT", body: { enabled } });
    } catch (error) {
      console.warn({ service: "workflow", task: "enqueue", reportId: id, code: error.code });
    }
  },
};
app.get("/health", async (_req, res) => {
  await db.prepare("SELECT 1").get();
  res.json({ status: "ok", service: "feedback" });
});
mountOpenApi(app, new URL("./openapi.yaml", import.meta.url));
apiMiddleware(app, db);
feedbackRoutes(app, { db, ai, sessionHours: Number(process.env.SESSION_HOURS || 24) });
staffRoutes(app, db);
reportRoutes(app, db);
listen(finishHttp(app), "feedback", () => db.close());
