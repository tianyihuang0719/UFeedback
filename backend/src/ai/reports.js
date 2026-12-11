import { authorizeIssue, triageReport, createTicket } from "../domain.js";
import { requireStaff } from "../auth.js";
import { AppError, fail, fields, text } from "../errors.js";
import { transaction } from "../db.js";
import { callService } from "../services.js";
import { validateTriage } from "./provider.js";

export const maintenanceEligible = (decision) =>
  decision.category === "facilities" && decision.urgency === "urgent" && !decision.needsReview;

function snapshotOf(report, issue, schoolId) {
  return {
    reportId: report.id,
    description: report.description,
    category: report.category,
    rating: report.rating,
    locationId: report.location_id,
    createdAt: report.created_at,
    schoolId,
    triage: report.triage_json ?? null,
    issue: {
      id: issue.id,
      status: issue.status,
      category: issue.category,
      updatedAt: issue.updated_at,
      manualOverride: Boolean(issue.manual_override),
    },
  };
}

function expectedState(value) {
  fields(value, ["issueId", "status", "updatedAt", "triage"], ["issueId", "status", "updatedAt", "triage"]);
  return value;
}

export function traceOf(toolsUsed) {
  if (toolsUsed === undefined || toolsUsed === null) return [];
  if (!Array.isArray(toolsUsed) || toolsUsed.length > 10)
    fail(400, "INVALID_FIELD", "toolsUsed must be a list of at most 10 tool calls.");
  return toolsUsed.map((item) => {
    fields(item, ["tool", "service", "args"], ["tool"]);
    const args = item.args ?? {};
    if (typeof args !== "object" || Array.isArray(args) || JSON.stringify(args).length > 1000)
      fail(400, "INVALID_FIELD", "Tool arguments must be a small JSON object.");
    return {
      tool: text(item.tool, "tool", { max: 60 }),
      ...(item.service === undefined ? {} : { service: text(item.service, "service", { max: 40 }) }),
      args,
    };
  });
}

function toolRequest(tool, decision) {
  if (!tool) return null;
  if (!maintenanceEligible(decision))
    fail(502, "AI_FORBIDDEN_TOOL", "The proposed ticket does not meet maintenance policy.");
  fields(tool, ["reason"], ["reason"]);
  return { reason: text(tool.reason, "reason", { max: 500 }) };
}

export function localReports(db) {
  async function load(id, actor) {
    const report = await db
      .prepare("SELECT * FROM reports WHERE id=? AND archived_at IS NULL")
      .get(id);
    if (!report) fail(404, "NOT_FOUND", "Report not found.");
    const location = await db
      .prepare("SELECT school_id FROM locations WHERE id=?")
      .get(report.location_id);
    const system = { id: null, role: "admin", schoolId: location.school_id };
    const issue = await authorizeIssue(db, report.issue_id, actor || system);
    return { report, issue, system };
  }

  async function apply(id, actor, expected, proposed, proposedTool, toolsUsed) {
    expectedState(expected);
    const { report, issue: current, system } = await load(id, actor);
    if (
      current.manual_override ||
      current.status === "resolved" ||
      (report.triage_json ?? null) !== expected.triage ||
      current.id !== expected.issueId ||
      current.status !== expected.status ||
      current.updated_at !== expected.updatedAt
    )
      fail(409, "AI_STALE_CONTEXT", "Staff changed this issue while AI was processing.");
    const decision = validateTriage(proposed);
    const tool = toolRequest(proposedTool, decision);
    const trace = traceOf(toolsUsed);
    const count = (
      await db
        .prepare("SELECT COUNT(*) AS n FROM reports WHERE issue_id=? AND archived_at IS NULL")
        .get(current.id)
    ).n;
    if (count === 1) await triageReport(db, id, decision, system, { source: "ai", toolsUsed: trace });
    else {
      const needsReview = decision.needsReview || decision.category !== current.category;
      await db.prepare("UPDATE reports SET triage_status=?,triage_json=? WHERE id=?").run(
        needsReview ? "needs_review" : "reviewed",
        JSON.stringify({
          ...decision,
          needsReview,
          source: "ai",
          ...(trace.length ? { toolsUsed: trace } : {}),
        }),
        id,
      );
      if (maintenanceEligible(decision) && current.category === "facilities")
        await db
          .prepare("UPDATE issues SET urgency='urgent',updated_at=? WHERE id=?")
          .run(new Date().toISOString(), current.id);
      if (decision.category !== current.category && tool)
        throw new AppError(409, "AI_GROUP_CONFLICT", "Grouped report needs staff review.");
    }
    const ticket = tool
      ? await createTicket(db, current.id, { reason: tool.reason }, system, { source: "ai" })
      : null;
    return { ticket: ticket?.ticket || null, created: ticket?.created ?? false };
  }

  return {
    async context(id, actor) {
      const { report, issue, system } = await load(id, actor);
      return snapshotOf(report, issue, system.schoolId);
    },
    apply: (id, actor, expected, decision, tool, toolsUsed) =>
      transaction(db, () => apply(id, actor, expected, decision, tool, toolsUsed)),
  };
}

export function remoteReports(feedback, authorization) {
  const path = (id, operation) =>
    "/internal/ai/reports/" + encodeURIComponent(id) + "/" + operation;
  return {
    context: (id) => callService(feedback, path(id, "context"), { authorization, body: {} }),
    apply: (id, _actor, expected, decision, tool, toolsUsed) =>
      callService(feedback, path(id, "apply"), {
        authorization,
        body: { expected, decision, tool: tool || null, toolsUsed: toolsUsed || [] },
      }),
  };
}

export function reportRoutes(app, db) {
  const reports = localReports(db);
  app.use("/internal/ai/reports", requireStaff);
  app.post("/internal/ai/reports/:id/context", async (req, res) =>
    res.json(await reports.context(req.params.id, req.user)),
  );
  app.post("/internal/ai/reports/:id/apply", async (req, res) => {
    fields(req.body, ["expected", "decision", "tool", "toolsUsed"], ["expected", "decision"]);
    res.json(
      await reports.apply(
        req.params.id,
        req.user,
        req.body.expected,
        req.body.decision,
        req.body.tool,
        req.body.toolsUsed,
      ),
    );
  });
}
