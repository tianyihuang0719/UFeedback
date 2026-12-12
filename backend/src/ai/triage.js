import { validateTriage } from "./provider.js";

export async function runTriage(provider, jobs, tools = {}) {
  const { lease, context } = await jobs.begin();
  const toolsUsed = [];
  const budget = { steps: 0 };
  let result, selection;
  try {
    const classified = await provider.classify(context, {
      getWeather: tools.getWeather
        ? async (schoolId) => {
            const data = await tools.getWeather(schoolId);
            toolsUsed.push({
              tool: "getCampusWeather",
              service: "feedback",
              args: { schoolId },
            });
            return data;
          }
        : undefined,
      budget,
    });
    const decision = validateTriage(classified);
    selection = await provider.selectMaintenance(context, decision, budget);
    if (selection) {
      toolsUsed.push({
        tool: "createMaintenanceTicket",
        service: "workflow",
        args: { reason: selection.reason },
      });
    }
    result = await jobs.commit(
      lease,
      decision,
      selection ? { reason: selection.reason } : null,
      toolsUsed,
    );
  } catch (error) {
    await jobs.note(lease, error.code || "AI_FAILED").catch(() => {});
    throw error;
  }
  if (selection) {
    try {
      await provider.acknowledge(
        selection,
        { ticket: result.ticket, created: result.created },
        budget,
      );
    } catch {
      result.job = await jobs
        .note(lease, "AI_ACKNOWLEDGEMENT_FAILED")
        .catch(() => ({ ...result.job, errorCode: "AI_ACKNOWLEDGEMENT_FAILED" }));
    }
  }
  return {
    job: result.job,
    decision: result.decision,
    ticket: result.ticket,
    toolsUsed: result.toolsUsed?.length ? result.toolsUsed : toolsUsed,
    aiGenerated: true,
  };
}
