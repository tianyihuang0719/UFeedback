import { randomUUID } from "node:crypto";
import { authorizeIssue, triageReport, createTicket } from "../domain.js";
import { AppError, fail, fields, text } from "../errors.js";
import { transaction } from "../db.js";
import { validateSummary, validateTriage } from "./provider.js";

const timestamp = () => new Date().toISOString();
export function createJobStore(db, dailyLimit = 50) {
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 10000)
    throw new Error("AI_DAILY_TASK_LIMIT must be an integer between 1 and 10000.");
  const status = async (id) =>
    (await db
      .prepare(
        'SELECT status,attempts,error_code AS "errorCode",updated_at AS "updatedAt" FROM ai_jobs WHERE report_id=?',
      )
      .get(id)) || null;
  const write = async (id, state, code = null, result = null) =>
    await db
      .prepare(
        `INSERT INTO ai_jobs(report_id,status,attempts,error_code,result_json,updated_at) VALUES (?,?,0,?,?,?)
    ON CONFLICT(report_id) DO UPDATE SET status=excluded.status,error_code=excluded.error_code,result_json=excluded.result_json,updated_at=excluded.updated_at`,
      )
      .run(id, state, code, result ? JSON.stringify(result) : null, timestamp());
  async function reserveBudget(task) {
    const used = (
      await db
        .prepare("SELECT COUNT(*) AS n FROM ai_usage WHERE created_at>=?")
        .get(timestamp().slice(0, 10))
    ).n;
    if (used >= dailyLimit)
      throw new AppError(
        429,
        "AI_BUDGET_LIMIT",
        "The configured daily AI task limit has been reached.",
      );
    await db
      .prepare("INSERT INTO ai_usage(id,task,created_at) VALUES (?,?,?)")
      .run(randomUUID(), task, timestamp());
  }

  async function records(id, actor) {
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

  async function begin(id, actor) {
    const { report, issue } = await records(id, actor);
    const job = await status(id);
    if (job?.status === "running" && Date.parse(job.updatedAt) > Date.now() - 180000)
      fail(409, "AI_RUNNING", "This report is already being processed.");
    if (issue.manual_override || JSON.parse(report.triage_json || "null")?.source === "staff")
      fail(409, "MANUAL_REVIEW_PROTECTED", "Staff-reviewed routing will not be overwritten by AI.");
    if (issue.status === "resolved")
      fail(409, "AI_STALE_CONTEXT", "The issue has already been resolved.");
    await reserveBudget("triage");
    const lease = randomUUID();
    await write(id, "running", null, {
      lease,
      actorId: actor?.id ?? null,
      issueId: issue.id,
      updatedAt: issue.updated_at,
      status: issue.status,
      triage: report.triage_json,
    });
    await db.prepare("UPDATE ai_jobs SET attempts=attempts+1 WHERE report_id=?").run(id);
    return {
      lease,
      context: {
        description: report.description,
        category: report.category,
        rating: report.rating,
        locationId: report.location_id,
        time: report.created_at,
      },
    };
  }

  async function ownedJob(id, lease, actor) {
    const row = await db
      .prepare("SELECT status,result_json FROM ai_jobs WHERE report_id=?")
      .get(id);
    const saved = JSON.parse(row?.result_json || "null");
    if (!saved || saved.lease !== lease || saved.actorId !== (actor?.id ?? null))
      fail(409, "AI_STALE_CONTEXT", "This AI job is no longer current.");
    return { status: row.status, saved };
  }

  async function commit(id, actor, lease, proposed, tool) {
    const job = await ownedJob(id, lease, actor);
    const { report, issue: current, system } = await records(id, actor);
    if (job.status === "succeeded") return { job: await status(id), ...job.saved.result };
    const previous = job.saved;
    if (
      job.status !== "running" ||
      current.manual_override ||
      current.status === "resolved" ||
      report.triage_json !== previous.triage ||
      current.id !== previous.issueId ||
      current.status !== previous.status ||
      current.updated_at !== previous.updatedAt
    )
      fail(409, "AI_STALE_CONTEXT", "Staff changed this issue while AI was processing.");
    const decision = validateTriage(proposed);
    const eligible =
      decision.category === "facilities" && decision.urgency === "urgent" && !decision.needsReview;
    if (tool) {
      if (!eligible)
        fail(502, "AI_FORBIDDEN_TOOL", "The proposed ticket does not meet maintenance policy.");
      fields(tool, ["reason"], ["reason"]);
      tool = { reason: text(tool.reason, "reason", { max: 500 }) };
    } else if (eligible) decision.needsReview = true;
    let ticket = null;
    const count = (
      await db
        .prepare("SELECT COUNT(*) AS n FROM reports WHERE issue_id=? AND archived_at IS NULL")
        .get(current.id)
    ).n;
    if (count === 1)
      await triageReport(db, id, decision, system, {
        source: "ai",
      });
    else {
      const needsReview = decision.needsReview || decision.category !== current.category;
      await db.prepare("UPDATE reports SET triage_status=?,triage_json=? WHERE id=?").run(
        needsReview ? "needs_review" : "reviewed",
        JSON.stringify({
          ...decision,
          needsReview,
          source: "ai",
        }),
        id,
      );
      if (eligible && current.category === "facilities")
        await db
          .prepare("UPDATE issues SET urgency='urgent',updated_at=? WHERE id=?")
          .run(timestamp(), current.id);
      if (decision.category !== current.category && tool)
        throw new AppError(409, "AI_GROUP_CONFLICT", "Grouped report needs staff review.");
    }
    if (tool)
      ticket = await createTicket(
        db,
        current.id,
        {
          reason: tool.reason,
        },
        system,
        {
          source: "ai",
        },
      );
    const result = { decision, ticket: ticket?.ticket || null, created: ticket?.created ?? false };
    await write(id, "succeeded", null, { lease, actorId: actor?.id ?? null, result });
    return { job: await status(id), ...result };
  }

  async function note(id, actor, lease, code) {
    const job = await ownedJob(id, lease, actor);
    if (job.status === "succeeded" && code === "AI_ACKNOWLEDGEMENT_FAILED")
      await db.prepare("UPDATE ai_jobs SET error_code=? WHERE report_id=?").run(code, id);
    else if (job.status === "running") await write(id, "failed", code);
    return status(id);
  }

  return {
    status,
    disable: (id, actor) =>
      transaction(db, async () => {
        await records(id, actor);
        await write(id, "disabled", "AI_NOT_CONFIGURED");
      }),
    enqueue: (id, enabled) =>
      write(id, enabled ? "queued" : "disabled", enabled ? null : "AI_NOT_CONFIGURED"),
    begin: (id, actor) => transaction(db, () => begin(id, actor)),
    commit: (id, actor, lease, decision, tool) =>
      transaction(db, () => commit(id, actor, lease, decision, tool)),
    note: (id, actor, lease, code) => transaction(db, () => note(id, actor, lease, code)),
    reserveBudget: (task) => transaction(db, () => reserveBudget(task)),
  };
}

export async function saveSummary(db, actor, stats, proposed) {
  if (!stats.reportCount) fail(409, "NO_DATA", "There are no reports in this date range.");
  if (
    actor.role === "staff" &&
    stats.category !== (actor.department === "general" ? "other" : actor.department)
  )
    fail(403, "FORBIDDEN", "Statistics are limited to your department.");
  const evidence = validateSummary(proposed, stats);
  const id = randomUUID();
  const content = [evidence.headline, ...evidence.points.map((point) => `• ${point.text}`)].join(
    "\n\n",
  );
  await db
    .prepare(
      `INSERT INTO weekly_summaries(id,start_at,end_at,category,content,stats_json,source,created_by,created_at,evidence_json,school_id)
    VALUES (?,?,?,?,?,?,'ai',?,?,?,?)`,
    )
    .run(
      id,
      stats.start,
      stats.end,
      stats.category,
      content,
      JSON.stringify(stats),
      actor.id,
      timestamp(),
      JSON.stringify(evidence),
      actor.schoolId,
    );
  return {
    id,
    status: "draft",
    source: "ai",
    content,
    stats,
    evidence,
  };
}
