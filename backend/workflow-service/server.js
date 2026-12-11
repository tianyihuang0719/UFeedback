import express from "express";
import { requireStaff } from "../src/auth.js";
import { openServiceDatabase } from "../src/db.js";
import { httpApp, finishHttp, rateLimit } from "../src/http.js";
import { createJobStore, saveSummary } from "../src/ai/jobs.js";
import { remoteReports } from "../src/ai/reports.js";
import { callService, remoteAuth, serviceConfig, listen } from "../src/services.js";
import { mountOpenApi } from "../src/docs.js";
import { fail, fields, text } from "../src/errors.js";
import { statsScope } from "../src/stats.js";
import { workflowRoutes } from "./routes.js";

const db = await openServiceDatabase();
const dailyLimit = Number(process.env.AI_DAILY_TASK_LIMIT || 50);
const feedback = serviceConfig("feedback");
const jobsFor = (req) =>
  createJobStore(db, dailyLimit, remoteReports(feedback, req.get("authorization")));
const reportId = (value) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))
    fail(400, "INVALID_FIELD", "reportId must be a report UUID.");
  return value;
};
const app = httpApp({ internalKey: serviceConfig("workflow").key, trustProxy: true });
app.get("/health", async (_req, res) => {
  await db.prepare("SELECT 1").get();
  res.json({ status: "ok", service: "workflow" });
});
mountOpenApi(app, new URL("./openapi.yaml", import.meta.url));
app.use("/internal", express.json({ limit: "256kb" }));
app.use("/api", rateLimit(db, "api", 300, 60000));
app.use(express.json({ limit: "32kb" }));
app.use(["/api", "/internal/ai"], remoteAuth(feedback));
workflowRoutes(app, db, {
  statsReader: (req) => (_actor, query) =>
    callService(feedback, "/api/staff/stats?" + new URLSearchParams(query), {
      authorization: req.get("authorization"),
      forwardedFor: req.ip,
    }),
});
app.get("/internal/jobs/:reportId", async (req, res) =>
  res.json({ job: await jobsFor(req).status(reportId(req.params.reportId)) }),
);
app.put("/internal/jobs/:reportId", async (req, res) => {
  fields(req.body, ["enabled"], ["enabled"]);
  if (typeof req.body.enabled !== "boolean")
    fail(400, "INVALID_FIELD", "enabled must be true or false.");
  const jobs = jobsFor(req);
  const id = reportId(req.params.reportId);
  await jobs.enqueue(id, req.body.enabled);
  res.json({ job: await jobs.status(id) });
});
app.use("/internal/ai", requireStaff);
const triage = "/internal/ai/reports/:id";
app.post(triage + "/begin", async (req, res) =>
  res.json(await jobsFor(req).begin(req.params.id, req.user)),
);
app.post(triage + "/complete", async (req, res) => {
  fields(req.body, ["lease", "decision", "toolsUsed"], ["lease", "decision"]);
  const { lease, decision, toolsUsed } = req.body;
  res.json(await jobsFor(req).commit(req.params.id, req.user, lease, decision, null, toolsUsed));
});
app.post(triage + "/createMaintenanceTicket", async (req, res) => {
  fields(req.body, ["lease", "decision", "tool", "toolsUsed"], ["lease", "decision", "tool"]);
  fields(req.body.tool, ["reason"], ["reason"]);
  res.json(
    await jobsFor(req).commit(
      req.params.id,
      req.user,
      req.body.lease,
      req.body.decision,
      req.body.tool,
      req.body.toolsUsed,
    ),
  );
});
app.post(triage + "/note", async (req, res) => {
  res.json(
    await jobsFor(req).note(
      req.params.id,
      req.user,
      req.body.lease,
      text(req.body.code, "code", { max: 80 }),
    ),
  );
});
app.post("/internal/ai/summary-budget", async (req, res) => {
  const scope = statsScope(req.user, req.body);
  await jobsFor(req).reserveBudget("summary");
  res.json(scope);
});
app.post("/internal/ai/summaries", async (req, res) => {
  const { scope, stats, evidence, toolsUsed } = req.body;
  if (
    !scope ||
    ["id", "schoolId", "role", "department"].some((key) => scope[key] !== req.user[key])
  )
    fail(403, "SCOPE_CHANGED", "Staff access changed while generating the summary.");
  res.status(201).json(await saveSummary(db, req.user, stats, evidence, toolsUsed));
});
listen(finishHttp(app), "workflow", () => db.close());
