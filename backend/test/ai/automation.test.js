import test from "node:test";
import assert from "node:assert/strict";
import { openDatabase, seedLocations } from "../../src/db.js";
import { createUser } from "../../src/auth.js";
import { createReport, patchIssue, triageReport } from "../../src/domain.js";
import { createAIService } from "../../src/ai/service.js";
import {
  createAIProvider,
  responseText,
  validateTriage,
} from "../../src/ai/provider.js";
import { evaluateTriage } from "../../src/ai/evaluate.js";
const decision = {
  category: "facilities",
  subcategory: "heating",
  sentiment: "negative",
  urgency: "urgent",
  reason: "Heating failure in an occupied classroom.",
  needsReview: false,
};
const sample = {
  locationId: "UWT-GWP",
  category: "facilities",
  rating: 2,
  description: "The heater is broken in an occupied cold classroom.",
  anonymous: true,
};
async function fixture(t) {
  const db = await openDatabase(":memory:");
  await seedLocations(db);
  t.after(async () => await db.close());
  const admin = await createUser(
    db,
    {
      email: "ai-admin@test.example",
      displayName: "Admin",
      password: "A-private-test-password",
      role: "admin",
    },
    {
      privileged: true,
    },
  );
  return {
    db,
    admin,
  };
}
const provider = (overrides = {}) => ({
  enabled: true,
  async classify() {
    return {
      ...decision,
    };
  },
  async selectMaintenance() {
    return {
      reason: "Inspect this classroom heater.",
    };
  },
  async acknowledge() {},
  ...overrides,
});
const jsonResponse = (value) =>
  new Response(JSON.stringify(value), {
    status: 200,
    headers: {
      "content-type": "application/json",
    },
  });
const textOutput = (value) => ({
  status: "completed",
  output: [
    {
      type: "message",
      content: [
        {
          type: "output_text",
          text: JSON.stringify(value),
        },
      ],
    },
  ],
});
test("unconfigured AI makes no network request and leaves feedback available for manual review", async (t) => {
  const { db, admin } = await fixture(t);
  let calls = 0;
  const adapter = createAIProvider({
    env: {},
    fetcher: async () => {
      calls++;
      throw new Error("must not call");
    },
  });
  const service = createAIService(db, {
    provider: adapter,
  });
  const report = await createReport(db, sample);
  await service.enqueue(report.report.id);
  await assert.rejects(
    () => service.run(report.report.id, admin),
    (error) => error.code === "AI_NOT_CONFIGURED",
  );
  assert.equal(calls, 0);
  assert.equal((await service.status(report.report.id)).status, "disabled");
  assert.equal(
    (
      await db
        .prepare("SELECT triage_status FROM reports WHERE id=?")
        .get(report.report.id)
    ).triage_status,
    "needs_review",
  );
});
test("validated AI tool requests create one real, correctly attributed ticket and retries do not duplicate it", async (t) => {
  const { db, admin } = await fixture(t);
  const report = await createReport(db, sample);
  let actualToolResult;
  const service = createAIService(db, {
    provider: provider({
      async acknowledge(_selection, result) {
        actualToolResult = result;
      },
    }),
  });
  const first = await service.run(report.report.id, admin),
    second = await service.run(report.report.id, admin);
  assert.equal(first.ticket.source, "ai");
  assert.equal(second.ticket.id, first.ticket.id);
  assert.equal(actualToolResult.created, false);
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM tickets").get()).n,
    1,
  );
  assert.equal(
    JSON.parse(
      (await db.prepare("SELECT triage_json FROM reports").get()).triage_json,
    ).source,
    "ai",
  );
  assert.equal((await service.status(report.report.id)).attempts, 2);
});
test("tool requests outside maintenance policy cannot change data or create tickets", async (t) => {
  const { db, admin } = await fixture(t);
  const report = await createReport(db, sample);
  const service = createAIService(db, {
    provider: provider({
      async classify() {
        return {
          ...decision,
          urgency: "normal",
        };
      },
    }),
  });
  await assert.rejects(
    () => service.run(report.report.id, admin),
    (error) => error.code === "AI_FORBIDDEN_TOOL",
  );
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM tickets").get()).n,
    0,
  );
  assert.equal(
    (await db.prepare("SELECT triage_json FROM reports").get()).triage_json,
    null,
  );
  assert.equal((await service.status(report.report.id)).status, "failed");
});
test("staff decisions are protected, including staff edits made while the model is responding", async (t) => {
  const { db, admin } = await fixture(t);
  const report = await createReport(db, sample);
  const service = createAIService(db, {
    provider: provider({
      async classify() {
        await patchIssue(
          db,
          report.issue.id,
          {
            title: "A staff-curated title",
          },
          admin,
        );
        return {
          ...decision,
        };
      },
    }),
  });
  await assert.rejects(
    () => service.run(report.report.id, admin),
    (error) => error.code === "AI_STALE_CONTEXT",
  );
  assert.equal(
    (await db.prepare("SELECT title FROM issues").get()).title,
    "A staff-curated title",
  );
  await triageReport(
    db,
    report.report.id,
    {
      ...decision,
      urgency: "normal",
    },
    admin,
  );
  await assert.rejects(
    () => service.run(report.report.id, admin),
    (error) => error.code === "MANUAL_REVIEW_PROTECTED",
  );
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM tickets").get()).n,
    0,
  );
});
test("missing required tool goes to review, and acknowledgement failure retains an executed ticket", async (t) => {
  const { db, admin } = await fixture(t);
  const first = await createReport(db, sample);
  const noTool = createAIService(db, {
    provider: provider({
      async selectMaintenance() {
        return null;
      },
    }),
  });
  await noTool.run(first.report.id, admin);
  assert.equal(
    (
      await db
        .prepare("SELECT triage_status FROM reports WHERE id=?")
        .get(first.report.id)
    ).triage_status,
    "needs_review",
  );
  const second = await createReport(db, sample);
  const ackFailed = createAIService(db, {
    provider: provider({
      async acknowledge() {
        throw new Error("upstream timeout");
      },
    }),
  });
  const result = await ackFailed.run(second.report.id, admin);
  assert.ok(result.ticket.id);
  assert.equal(result.job.status, "succeeded");
  assert.equal(result.job.errorCode, "AI_ACKNOWLEDGEMENT_FAILED");
});
test("daily workflow limit prevents additional billable tasks", async (t) => {
  const { db, admin } = await fixture(t);
  const first = await createReport(db, sample),
    second = await createReport(db, sample);
  let calls = 0;
  const service = createAIService(db, {
    dailyLimit: 1,
    provider: provider({
      async classify() {
        calls++;
        return {
          ...decision,
        };
      },
    }),
  });
  await service.run(first.report.id, admin);
  await assert.rejects(
    () => service.run(second.report.id, admin),
    (error) => error.code === "AI_BUDGET_LIMIT",
  );
  assert.equal(calls, 1);
});
test("Responses adapter uses strict schema, bounds tool arguments and sends actual execution results back", async () => {
  const bodies = [];
  const responses = [
    textOutput(decision),
    {
      status: "completed",
      output: [
        {
          type: "reasoning",
          id: "reasoning-item",
        },
        {
          type: "function_call",
          name: "createMaintenanceTicket",
          call_id: "tool-call",
          arguments: '{"reason":"Inspect heater"}',
        },
      ],
    },
    textOutput({
      done: true,
    }),
  ];
  const adapter = createAIProvider({
    env: {
      AI_ENABLED: "1",
      OPENAI_API_KEY: "offline-test-placeholder",
      OPENAI_MODEL: "configured-test-model",
    },
    fetcher: async (_url, options) => {
      bodies.push(JSON.parse(options.body));
      return jsonResponse(responses.shift());
    },
  });
  assert.deepEqual(await adapter.classify(sample), decision);
  const selection = await adapter.selectMaintenance(sample, decision);
  await adapter.acknowledge(selection, {
    ticket: {
      id: "real-database-id",
    },
    created: true,
  });
  assert.equal(bodies[0].text.format.strict, true);
  assert.equal(bodies[0].store, false);
  assert.equal(bodies[1].tools[0].strict, true);
  assert.equal(bodies[1].parallel_tool_calls, false);
  assert.ok(bodies[2].input.some((item) => item.type === "reasoning"));
  assert.ok(
    bodies[2].input.some(
      (item) =>
        item.type === "function_call_output" &&
        JSON.parse(item.output).ticket.id === "real-database-id",
    ),
  );
});
test("unknown tool arguments, refusals and incomplete responses fail closed", async () => {
  assert.throws(() =>
    validateTriage({
      ...decision,
      issueId: "someone-else",
    }),
  );
  assert.throws(
    () =>
      responseText({
        status: "incomplete",
        output: [],
      }),
    (error) => error.code === "AI_INCOMPLETE",
  );
  assert.throws(
    () =>
      responseText({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "refusal",
              },
            ],
          },
        ],
      }),
    (error) => error.code === "AI_REFUSED",
  );
  const adapter = createAIProvider({
    env: {
      AI_ENABLED: "1",
      OPENAI_API_KEY: "offline-test-placeholder",
      OPENAI_MODEL: "test",
    },
    fetcher: async () =>
      jsonResponse({
        status: "completed",
        output: [
          {
            type: "function_call",
            name: "createMaintenanceTicket",
            call_id: "call",
            arguments: '{"reason":"test","issueId":"unrelated"}',
          },
        ],
      }),
  });
  await assert.rejects(
    () => adapter.selectMaintenance(sample, decision),
    (error) => error.code === "AI_INVALID_TOOL",
  );
});
test("AI summary reads the scoped stats tool, validates evidence and persists an unpublished snapshot", async (t) => {
  const { db, admin } = await fixture(t);
  const report = await createReport(db, sample);
  const bodies = [];
  const outputs = [
    {
      status: "completed",
      output: [
        {
          type: "function_call",
          name: "getFeedbackStats",
          call_id: "stats-call",
          arguments: "{}",
        },
      ],
    },
    textOutput({
      headline: "Heating needs attention",
      points: [
        {
          text: "Reports describe a cold classroom and a heating problem.",
          issueIds: [report.issue.id],
        },
      ],
    }),
  ];
  const adapter = createAIProvider({
    env: {
      AI_ENABLED: "1",
      OPENAI_API_KEY: "offline-test-placeholder",
      OPENAI_MODEL: "test",
    },
    fetcher: async (_url, options) => {
      bodies.push(JSON.parse(options.body));
      return jsonResponse(outputs.shift());
    },
  });
  const service = createAIService(db, {
    provider: adapter,
  });
  const summary = await service.summary(admin, {});
  assert.equal(summary.status, "draft");
  assert.equal(summary.stats.reportCount, 1);
  assert.equal(summary.source, "ai");
  const actual = bodies[1].input.find(
    (item) => item.type === "function_call_output",
  );
  assert.equal(JSON.parse(actual.output).reportCount, 1);
  assert.equal(
    (await db.prepare("SELECT status FROM weekly_summaries").get()).status,
    "draft",
  );
});
test("summary narrative with fabricated evidence or numerical claims is rejected", async () => {
  for (const point of [
    {
      text: "Heating needs review.",
      issueIds: ["not-in-snapshot"],
    },
    {
      text: "There were 99 reports.",
      issueIds: ["issue-one"],
    },
  ]) {
    let call = 0;
    const adapter = createAIProvider({
      env: {
        AI_ENABLED: "1",
        OPENAI_API_KEY: "offline-test-placeholder",
        OPENAI_MODEL: "test",
      },
      fetcher: async () =>
        jsonResponse(
          call++
            ? textOutput({
                headline: "Weekly concerns",
                points: [point],
              })
            : {
                status: "completed",
                output: [
                  {
                    type: "function_call",
                    name: "getFeedbackStats",
                    call_id: "s",
                    arguments: "{}",
                  },
                ],
              },
        ),
    });
    await assert.rejects(
      () =>
        adapter.summarize({
          topIssues: [
            {
              id: "issue-one",
            },
          ],
        }),
      (error) => error.code === "AI_UNGROUNDED_SUMMARY",
    );
  }
});
test("evaluation reports errors as inconclusive instead of counting them as correct classifications", async () => {
  let count = 0;
  const result = await evaluateTriage(
    {
      async classify() {
        if (count++ === 0)
          throw Object.assign(new Error("offline"), {
            code: "AI_UNAVAILABLE",
          });
        return {
          ...decision,
          urgency: "normal",
        };
      },
    },
    [
      {
        id: "error-case",
        ...sample,
        expectedCategory: "facilities",
        expectedUrgency: "urgent",
        expectedNeedsReview: false,
      },
      {
        id: "missed-urgent",
        ...sample,
        expectedCategory: "facilities",
        expectedUrgency: "urgent",
        expectedNeedsReview: false,
      },
    ],
  );
  assert.equal(result.cases, 2);
  assert.equal(result.completed, 1);
  assert.equal(result.errors, 1);
  assert.equal(result.urgentCasesEvaluated, 1);
  assert.equal(result.missedUrgentCases, 1);
});
