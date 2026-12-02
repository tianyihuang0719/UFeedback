import { openServiceDatabase } from "../src/db.js";
import { httpApp, apiMiddleware, finishHttp } from "../src/http.js";
import { createJobStore } from "../src/ai/jobs.js";
import { serviceConfig, listen } from "../src/services.js";
import { feedbackRoutes } from "./routes.js";

const db = await openServiceDatabase();
const app = httpApp({ internalKey: serviceConfig("feedback").key, trustProxy: true });
const jobs = createJobStore(db);
const enabled = process.env.AI_AVAILABLE === "1";
app.get("/health", async (_req, res) => {
  await db.prepare("SELECT 1").get();
  res.json({ status: "ok", service: "feedback" });
});
apiMiddleware(app, db);
feedbackRoutes(app, {
  db,
  ai: { enabled, status: jobs.status, enqueue: (id) => jobs.enqueue(id, enabled) },
  sessionHours: Number(process.env.SESSION_HOURS || 24),
});
listen(finishHttp(app), "feedback", () => db.close());
