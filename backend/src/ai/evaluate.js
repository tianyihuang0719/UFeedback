import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { createAIProvider, validateTriage } from "./provider.js";

export async function evaluateTriage(provider, cases) {
  const rows = [];
  for (const item of cases) {
    try {
      const prediction = validateTriage(
        await provider.classify({
          locationId: item.locationId,
          category: item.category,
          rating: item.rating,
          description: item.description,
        }),
      );
      rows.push({
        id: item.id,
        prediction,
        expected: {
          category: item.expectedCategory,
          urgency: item.expectedUrgency,
          needsReview: item.expectedNeedsReview,
        },
      });
    } catch (error) {
      rows.push({ id: item.id, errorCode: error.code || "REQUEST_FAILED" });
    }
  }
  const valid = rows.filter((row) => !row.errorCode);
  const urgent = valid.filter((row) => row.expected.urgency === "urgent"),
    ordinary = valid.filter((row) => row.expected.urgency !== "urgent");
  return {
    cases: rows.length,
    completed: valid.length,
    errors: rows.length - valid.length,
    correctCategories: valid.filter(
      (row) => row.prediction.category === row.expected.category,
    ).length,
    urgentCasesEvaluated: urgent.length,
    missedUrgentCases: urgent.filter(
      (row) => row.prediction.urgency !== "urgent",
    ).length,
    nonUrgentCasesEvaluated: ordinary.length,
    falseUrgentCases: ordinary.filter(
      (row) => row.prediction.urgency === "urgent",
    ).length,
    expectedReviewCasesEvaluated: valid.filter(
      (row) => row.expected.needsReview,
    ).length,
    missedReviewCases: valid.filter(
      (row) => row.expected.needsReview && !row.prediction.needsReview,
    ).length,
    rows,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const provider = createAIProvider();
    if (process.env.RUN_LIVE_AI_EVAL !== "1" || !provider.enabled)
      throw new Error(
        "Live evaluation is opt-in. Configure AI_ENABLED, OPENAI_API_KEY and OPENAI_MODEL, then set RUN_LIVE_AI_EVAL=1. This uses paid API requests.",
      );
    const cases = JSON.parse(
      readFileSync(
        new URL("../../fixtures/ai/reports.json", import.meta.url),
        "utf8",
      ),
    );
    const result = await evaluateTriage(provider, cases);
    mkdirSync("./data/evaluations", { recursive: true });
    writeFileSync(
      `./data/evaluations/${Date.now()}.json`,
      JSON.stringify(
        {
          model: process.env.OPENAI_MODEL,
          createdAt: new Date().toISOString(),
          ...result,
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
    console.log({
      cases: result.cases,
      completed: result.completed,
      errors: result.errors,
      correctCategories: result.correctCategories,
      missedUrgentCases: result.missedUrgentCases,
      falseUrgentCases: result.falseUrgentCases,
    });
    console.log(
      "Counts describe this small synthetic dataset only. Errors are inconclusive and excluded from category/urgency denominators.",
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
