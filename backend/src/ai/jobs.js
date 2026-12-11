import { randomUUID } from "node:crypto";
import { AppError, fail } from "../errors.js";
import { transaction } from "../db.js";
import { validateSummary, validateTriage } from "./provider.js";
import { localReports, maintenanceEligible, traceOf } from "./reports.js";

const timestamp = () => new Date().toISOString();
export function createJobStore(db, dailyLimit = 50, reports = localReports(db)) {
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

  async function begin(id, actor, context) {
    const job = await status(id);
    if (job?.status === "running" && Date.parse(job.updatedAt) > Date.now() - 180000)
      fail(409, "AI_RUNNING", "This report is already being processed.");
    if (context.issue.manualOverride || JSON.parse(context.triage || "null")?.source === "staff")
      fail(409, "MANUAL_REVIEW_PROTECTED", "Staff-reviewed routing will not be overwritten by AI.");
    if (context.issue.status === "resolved")
      fail(409, "AI_STALE_CONTEXT", "The issue has already been resolved.");
    await reserveBudget("triage");
    const lease = randomUUID();
    await write(id, "running", null, {
      lease,
      actorId: actor?.id ?? null,
      issueId: context.issue.id,
      updatedAt: context.issue.updatedAt,
      status: context.issue.status,
      triage: context.triage,
    });
    await db.prepare("UPDATE ai_jobs SET attempts=attempts+1 WHERE report_id=?").run(id);
    return {
      lease,
      context: {
        description: context.description,
        category: context.category,
        rating: context.rating,
        locationId: context.locationId,
        schoolId: context.schoolId,
        time: context.createdAt,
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

  async function prepareCommit(id, actor, lease, proposed, tool, toolsUsed) {
    const job = await ownedJob(id, lease, actor);
    if (job.status === "succeeded")
      return { done: { job: await status(id), ...job.saved.result } };
    if (job.status !== "running")
      fail(409, "AI_STALE_CONTEXT", "Staff changed this issue while AI was processing.");
    const trace = traceOf(toolsUsed);
    const decision = validateTriage(proposed);
    if (!tool && maintenanceEligible(decision)) decision.needsReview = true;
    const { issueId, status: issueStatus, updatedAt, triage } = job.saved;
    return { decision, trace, expected: { issueId, status: issueStatus, updatedAt, triage } };
  }

  async function finishCommit(id, actor, lease, prepared, applied) {
    const job = await ownedJob(id, lease, actor);
    if (job.status !== "running")
      fail(409, "AI_STALE_CONTEXT", "This AI job is no longer current.");
    const result = {
      decision: prepared.decision,
      ticket: applied.ticket || null,
      created: applied.created ?? false,
      toolsUsed: prepared.trace,
    };
    await write(id, "succeeded", null, { lease, actorId: actor?.id ?? null, result });
    return { job: await status(id), ...result };
  }

  async function commit(id, actor, lease, proposed, tool, toolsUsed) {
    const prepared = await transaction(db, () =>
      prepareCommit(id, actor, lease, proposed, tool, toolsUsed),
    );
    if (prepared.done) return prepared.done;
    const applied = await reports.apply(
      id,
      actor,
      prepared.expected,
      prepared.decision,
      tool,
      prepared.trace,
    );
    return transaction(db, () => finishCommit(id, actor, lease, prepared, applied));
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
    async disable(id, actor) {
      await reports.context(id, actor);
      await transaction(db, () => write(id, "disabled", "AI_NOT_CONFIGURED"));
    },
    enqueue: (id, enabled) =>
      write(id, enabled ? "queued" : "disabled", enabled ? null : "AI_NOT_CONFIGURED"),
    async begin(id, actor) {
      const context = await reports.context(id, actor);
      return transaction(db, () => begin(id, actor, context));
    },
    commit,
    note: (id, actor, lease, code) => transaction(db, () => note(id, actor, lease, code)),
    reserveBudget: (task) => transaction(db, () => reserveBudget(task)),
  };
}

export async function saveSummary(db, actor, stats, proposed, toolsUsed = []) {
  if (!stats.reportCount) fail(409, "NO_DATA", "There are no reports in this date range.");
  if (
    actor.role === "staff" &&
    stats.category !== (actor.department === "general" ? "other" : actor.department)
  )
    fail(403, "FORBIDDEN", "Statistics are limited to your department.");
  const validated = validateSummary(proposed, stats);
  const trace = traceOf(toolsUsed);
  const evidence = trace.length ? { ...validated, toolsUsed: trace } : validated;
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
    ...(trace.length ? { toolsUsed: trace } : {}),
    aiGenerated: true,
  };
}
