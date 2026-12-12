import { createAIProvider } from "./provider.js";
import { createJobStore, saveSummary } from "./jobs.js";
import { runTriage } from "./triage.js";
import { AppError } from "../errors.js";
import { getFeedbackStats } from "../stats.js";

export function createAIService(db, { provider = createAIProvider(), dailyLimit = 50 } = {}) {
  const jobs = createJobStore(db, dailyLimit);
  async function run(id, actor = null) {
    if (!provider.enabled) {
      await jobs.disable(id, actor);
      throw new AppError(
        503,
        "AI_NOT_CONFIGURED",
        "AI is not configured. Manual review is available.",
      );
    }
    return runTriage(provider, {
      begin: () => jobs.begin(id, actor),
      commit: (lease, decision, tool, toolsUsed) =>
        jobs.commit(id, actor, lease, decision, tool, toolsUsed),
      note: (lease, code) => jobs.note(id, actor, lease, code),
    });
  }
  return {
    enabled: provider.enabled,
    status: jobs.status,
    run,
    enqueue: (id) => jobs.enqueue(id, provider.enabled),
    async drain() {
      if (!provider.enabled) return;
      const rows = await db
        .prepare("SELECT report_id FROM ai_jobs WHERE status='queued' ORDER BY updated_at LIMIT 5")
        .all();
      for (const row of rows) {
        try {
          await run(row.report_id);
        } catch {}
      }
    },
    async recover() {
      await db
        .prepare("UPDATE ai_jobs SET status='queued',error_code='RESTARTED' WHERE status='running'")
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
        throw new AppError(409, "NO_DATA", "There are no reports in this date range.");
      await jobs.reserveBudget("summary");
      return saveSummary(db, actor, stats, await provider.summarize(stats));
    },
  };
}
