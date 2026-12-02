import { validateTriage } from "./provider.js";

export async function runTriage(provider, jobs) {
  const { lease, context } = await jobs.begin();
  let result, selection;
  try {
    const decision = validateTriage(await provider.classify(context));
    selection = await provider.selectMaintenance(context, decision);
    result = await jobs.commit(lease, decision, selection ? { reason: selection.reason } : null);
  } catch (error) {
    await jobs.note(lease, error.code || "AI_FAILED").catch(() => {});
    throw error;
  }
  if (selection) {
    try {
      await provider.acknowledge(selection, { ticket: result.ticket, created: result.created });
    } catch {
      result.job = await jobs
        .note(lease, "AI_ACKNOWLEDGEMENT_FAILED")
        .catch(() => ({ ...result.job, errorCode: "AI_ACKNOWLEDGEMENT_FAILED" }));
    }
  }
  return { job: result.job, decision: result.decision, ticket: result.ticket };
}
