import express from "express";
import { requireStaff } from "../src/auth.js";
import { openServiceDatabase } from "../src/db.js";
import { httpApp, apiMiddleware, finishHttp } from "../src/http.js";
import { createJobStore, saveSummary } from "../src/ai/jobs.js";
import { serviceConfig, listen } from "../src/services.js";
import { fail, fields, text } from "../src/errors.js";
import { statsScope } from "../src/stats.js";
import { workflowRoutes } from "./routes.js";

const db = await openServiceDatabase();
const jobs = createJobStore(db, Number(process.env.AI_DAILY_TASK_LIMIT || 50));
const app = httpApp({ internalKey: serviceConfig("workflow").key, trustProxy: true });
app.get("/health", async (_req, res) => {
  await db.prepare("SELECT 1").get();
  res.json({ status: "ok", service: "workflow" });
});
// A yearly stats snapshot can exceed the public JSON limit.
app.use("/internal", express.json({ limit: "256kb" }));
apiMiddleware(app, db);
workflowRoutes(app, db);
app.use("/internal/ai", requireStaff);
const triage = "/internal/ai/reports/:id";
app.post(triage + "/begin", async (req, res) =>
  res.json(await jobs.begin(req.params.id, req.user)),
);
app.post(triage + "/complete", async (req, res) => {
  const { lease, decision } = req.body;
  res.json(await jobs.commit(req.params.id, req.user, lease, decision, null));
});
app.post(triage + "/createMaintenanceTicket", async (req, res) => {
  fields(req.body, ["lease", "decision", "tool"], ["lease", "decision", "tool"]);
  fields(req.body.tool, ["reason"], ["reason"]);
  res.json(
    await jobs.commit(req.params.id, req.user, req.body.lease, req.body.decision, req.body.tool),
  );
});
app.post(triage + "/note", async (req, res) => {
  res.json(
    await jobs.note(
      req.params.id,
      req.user,
      req.body.lease,
      text(req.body.code, "code", { max: 80 }),
    ),
  );
});
app.post("/internal/ai/summary-budget", async (req, res) => {
  const scope = statsScope(req.user, req.body);
  await jobs.reserveBudget("summary");
  res.json(scope);
});
app.post("/internal/ai/summaries", async (req, res) => {
  const { scope, stats, evidence } = req.body;
  if (
    !scope ||
    ["id", "schoolId", "role", "department"].some((key) => scope[key] !== req.user[key])
  )
    fail(403, "SCOPE_CHANGED", "Staff access changed while generating the summary.");
  res.status(201).json(await saveSummary(db, req.user, stats, evidence));
});
listen(finishHttp(app), "workflow", () => db.close());
