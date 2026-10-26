import { randomUUID } from "node:crypto";
import {
  createAIProvider,
  validateTriage,
  validateSummary,
} from "./provider.js";
import { authorizeIssue, triageReport, createTicket } from "../domain.js";
import { transaction } from "../db.js";
import { AppError } from "../errors.js";
import { getFeedbackStats } from "../stats.js";

const timestamp = () => new Date().toISOString();
export function createAIService(
  db,
  { provider = createAIProvider(), dailyLimit = 50 } = {},
) {
  const running = new Set();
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
      .run(
        id,
        state,
        code,
        result ? JSON.stringify(result) : null,
        timestamp(),
      );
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
  async function run(id, actor = null) {
    const report = await db.prepare("SELECT * FROM reports WHERE id=?").get(id);
    if (!report) throw new AppError(404, "NOT_FOUND", "Report not found.");
    const location = await db
      .prepare("SELECT school_id FROM locations WHERE id=?")
      .get(report.location_id);
    const system = { id: null, role: "admin", schoolId: location.school_id };
    const issue = await authorizeIssue(db, report.issue_id, actor || system);
    if (!provider.enabled) {
      await write(id, "disabled", "AI_NOT_CONFIGURED");
      throw new AppError(
        503,
        "AI_NOT_CONFIGURED",
        "AI is not configured. Manual review is available.",
      );
    }
    if (running.has(id))
      throw new AppError(
        409,
        "AI_RUNNING",
        "This report is already being processed.",
      );
    if (
      issue.manual_override ||
      (report.triage_json && JSON.parse(report.triage_json).source === "staff")
    )
      throw new AppError(
        409,
        "MANUAL_REVIEW_PROTECTED",
        "Staff-reviewed routing will not be overwritten by AI.",
      );
    await reserveBudget("triage");
    await running.add(id);
    await write(id, "running");
    await db
      .prepare("UPDATE ai_jobs SET attempts=attempts+1 WHERE report_id=?")
      .run(id);
    const context = {
      description: report.description,
      category: report.category,
      rating: report.rating,
      locationId: report.location_id,
      time: report.created_at,
    };
    let committed = false;
    try {
      const decision = validateTriage(await provider.classify(context));
      const eligible =
        decision.category === "facilities" &&
        decision.urgency === "urgent" &&
        !decision.needsReview;
      const selection = await provider.selectMaintenance(context, decision);
      if (selection && !eligible)
        throw new AppError(
          502,
          "AI_FORBIDDEN_TOOL",
          "The proposed tool action does not meet maintenance policy.",
        );
      if (eligible && !selection) decision.needsReview = true;
      let ticket = null;
      await transaction(db, async () => {
        const fresh = await db
          .prepare("SELECT triage_json,issue_id FROM reports WHERE id=?")
          .get(id);
        const current = await authorizeIssue(db, fresh.issue_id, system);
        if (
          fresh.triage_json !== report.triage_json ||
          fresh.issue_id !== report.issue_id ||
          current.manual_override ||
          current.status !== issue.status ||
          current.updated_at !== issue.updated_at ||
          current.status === "resolved"
        )
          throw new AppError(
            409,
            "AI_STALE_CONTEXT",
            "Staff changed this issue while AI was processing.",
          );
        const count = (
          await db
            .prepare("SELECT COUNT(*) AS n FROM reports WHERE issue_id=?")
            .get(current.id)
        ).n;
        if (count === 1)
          await triageReport(db, id, decision, system, {
            source: "ai",
          });
        else {
          const needsReview =
            decision.needsReview || decision.category !== current.category;
          await db
            .prepare(
              "UPDATE reports SET triage_status=?,triage_json=? WHERE id=?",
            )
            .run(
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
              .prepare(
                "UPDATE issues SET urgency='urgent',updated_at=? WHERE id=?",
              )
              .run(timestamp(), current.id);
          if (decision.category !== current.category && selection)
            throw new AppError(
              409,
              "AI_GROUP_CONFLICT",
              "Grouped report needs staff review.",
            );
        }
        if (selection)
          ticket = await createTicket(
            db,
            current.id,
            {
              reason: selection.reason,
            },
            system,
            {
              source: "ai",
            },
          );
        await write(id, "succeeded", null, {
          decision,
          ticket: ticket?.ticket || null,
        });
        committed = true;
      });
      let warning = null;
      if (selection) {
        try {
          await provider.acknowledge(selection, ticket);
        } catch {
          warning = "AI_ACKNOWLEDGEMENT_FAILED";
        }
      }
      if (warning)
        await db
          .prepare("UPDATE ai_jobs SET error_code=? WHERE report_id=?")
          .run(warning, id);
      return {
        job: await status(id),
        decision,
        ticket: ticket?.ticket || null,
      };
    } catch (error) {
      if (!committed) await write(id, "failed", error.code || "AI_FAILED");
      throw error;
    } finally {
      running.delete(id);
    }
  }
  return {
    enabled: provider.enabled,
    status,
    run,
    async enqueue(id) {
      await write(
        id,
        provider.enabled ? "queued" : "disabled",
        provider.enabled ? null : "AI_NOT_CONFIGURED",
      );
    },
    async drain() {
      if (!provider.enabled) return;
      const rows = await db
        .prepare(
          "SELECT report_id FROM ai_jobs WHERE status='queued' ORDER BY updated_at LIMIT 5",
        )
        .all();
      for (const row of rows) {
        try {
          await run(row.report_id);
        } catch {}
      }
    },
    async recover() {
      await db
        .prepare(
          "UPDATE ai_jobs SET status='queued',error_code='RESTARTED' WHERE status='running'",
        )
        .run();
    },
    async summary(actor, query) {
      if (!provider.enabled)
        throw new AppError(
          503,
          "AI_NOT_CONFIGURED",
          "AI is not configured. Create a manual summary draft instead.",
        );
      const stats = await getFeedbackStats(db, actor, query);
      if (!stats.reportCount)
        throw new AppError(
          409,
          "NO_DATA",
          "There are no reports in this date range.",
        );
      await reserveBudget("summary");
      const evidence = validateSummary(await provider.summarize(stats), stats);
      const id = randomUUID();
      const content = [
        evidence.headline,
        ...evidence.points.map((point) => `• ${point.text}`),
      ].join("\n\n");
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
    },
  };
}
