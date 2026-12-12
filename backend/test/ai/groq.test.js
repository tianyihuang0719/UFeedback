import assert from "node:assert/strict";
import test from "node:test";
import { createGroqProvider } from "../../ai-service/groq.js";

const env = { AI_ENABLED: "1", GROQ_API_KEY: "test-only", GROQ_MODEL: "fixture" };
const provider = (fetcher) => createGroqProvider({ env, fetcher, log() {} });
function completion(message, finish_reason) {
  return Response.json({ choices: [{ message, finish_reason }] });
}
function statsCall(args = {}) {
  return completion(
    {
      tool_calls: [
        {
          id: "abc",
          type: "function",
          function: { name: "getFeedbackStats", arguments: JSON.stringify(args) },
        },
      ],
    },
    "tool_calls",
  );
}

test("Groq cannot extend the stats scope via model arguments or run the tool on rate limit", async () => {
  let reads = 0;
  for (const [response, code] of [
    [statsCall({ schoolId: "another" }), "AI_INVALID_TOOL"],
    [Response.json({}, { status: 429 }), "AI_RATE_LIMITED"],
  ]) {
    await assert.rejects(
      () =>
        provider(async () => response).summary(() => {
          reads++;
        }),
      (err) => err.code === code,
    );
  }
  assert.equal(reads, 0);
});

test("Groq draft schema uses the fetched issue IDs and rejects a fabricated citation", async () => {
  let calls = 0;
  const adapter = provider(async (_url, options) => {
    if (++calls === 1) return statsCall();
    const body = JSON.parse(options.body);
    assert.equal(body.messages.at(-1).role, "tool");
    assert.equal(body.messages.at(-1).tool_call_id, "abc");
    const schema = body.response_format.json_schema.schema;
    assert.deepEqual(schema.properties.points.items.properties.issueIds.items.enum, ["real-issue"]);
    return completion(
      {
        content: JSON.stringify({
          headline: "Facility concerns",
          points: [{ text: "Staff should check the leak.", issueIds: ["invented"] }],
        }),
      },
      "stop",
    );
  });
  await assert.rejects(
    () => adapter.summary(async () => ({ reportCount: 1, topIssues: [{ id: "real-issue" }] })),
    (err) => err.code === "AI_UNGROUNDED_SUMMARY",
  );
});

test("Groq classify invokes getCampusWeather tool when provided and falls back on deprecated model", async () => {
  const modelsTried = [];
  let weatherCalls = 0;
  let step = 0;
  const adapter = createGroqProvider({
    env: {
      AI_ENABLED: "1",
      GROQ_API_KEY: "test-only",
      GROQ_MODEL: "retired-model",
      GROQ_FALLBACK_MODEL: "llama-3.3-70b-versatile",
    },
    log() {},
    fetcher: async (_url, options) => {
      const body = JSON.parse(options.body);
      modelsTried.push(body.model);
      if (body.model === "retired-model") {
        return Response.json({ error: { code: "model_decommissioned" } }, { status: 400 });
      }
      step++;
      if (step === 1) {
        return completion(
          {
            tool_calls: [
              {
                id: "w1",
                type: "function",
                function: {
                  name: "getCampusWeather",
                  arguments: JSON.stringify({ schoolId: "uw-tacoma" }),
                },
              },
            ],
          },
          "tool_calls",
        );
      }
      assert.equal(body.messages.at(-1).role, "tool");
      return completion(
        {
          content: JSON.stringify({
            category: "facilities",
            subcategory: "heating",
            sentiment: "negative",
            urgency: "urgent",
            reason: "Cold weather makes broken classroom heat urgent.",
            needsReview: false,
          }),
        },
        "stop",
      );
    },
  });

  const decision = await adapter.classify(
    {
      description: "Classroom heater is broken.",
      category: "facilities",
      rating: 1,
      locationId: "UWT-GWP",
      schoolId: "uw-tacoma",
    },
    {
      getWeather: async (schoolId) => {
        weatherCalls++;
        return { schoolId, temperatureF: 33, condition: "Slight rain" };
      },
    },
  );
  assert.equal(weatherCalls, 1);
  assert.equal(decision.urgency, "urgent");
  assert.equal(modelsTried[0], "retired-model");
  assert.ok(modelsTried.includes("llama-3.3-70b-versatile"));
});

const urgentDecision = {
  category: "facilities",
  subcategory: "plumbing",
  sentiment: "negative",
  urgency: "urgent",
  reason: "Active leak.",
  needsReview: false,
};
const leakContext = {
  description: "Water is leaking beside the outlets.",
  category: "facilities",
  rating: 1,
  locationId: "UWT-GWP",
  schoolId: "uw-tacoma",
};
function ticketCall() {
  return completion(
    {
      tool_calls: [
        {
          id: "t1",
          type: "function",
          function: { name: "createMaintenanceTicket", arguments: JSON.stringify({ reason: "Fix the leak." }) },
        },
      ],
    },
    "tool_calls",
  );
}

test("Groq failures map to 429 for rate limits and 503 when Groq is unreachable or failing", async () => {
  const cases = [
    [async () => Response.json({ error: { code: "rate_limit_exceeded" } }, { status: 429 }), 429, "AI_RATE_LIMITED"],
    [async () => Response.json({ error: { code: "internal" } }, { status: 500 }), 503, "AI_PROVIDER_ERROR"],
    [async () => Response.json({ error: { code: "invalid_api_key" } }, { status: 401 }), 503, "AI_PROVIDER_ERROR"],
    [async () => {
      throw new TypeError("fetch failed");
    }, 503, "AI_UNAVAILABLE"],
  ];
  for (const [fetcher, status, code] of cases) {
    const error = await provider(fetcher).selectMaintenance(leakContext, urgentDecision).catch((e) => e);
    assert.deepEqual([error.status, error.code], [status, code]);
  }
});

test("Groq is called once per request with no hidden SDK retries", async () => {
  let calls = 0;
  const error = await provider(async () => {
    calls++;
    return Response.json({}, { status: 503 });
  })
    .selectMaintenance(leakContext, urgentDecision)
    .catch((e) => e);
  assert.equal(error.code, "AI_PROVIDER_ERROR");
  assert.equal(calls, 1);
});

test("one agent run shares a step budget capped at MAX_STEPS model requests", async () => {
  const { MAX_STEPS } = await import("../../ai-service/groq.js");
  assert.equal(MAX_STEPS, 5);
  let calls = 0;
  const adapter = provider(async () => {
    calls++;
    return ticketCall();
  });
  const budget = { steps: 0 };
  for (let i = 0; i < MAX_STEPS; i++) await adapter.selectMaintenance(leakContext, urgentDecision, budget);
  const error = await adapter.selectMaintenance(leakContext, urgentDecision, budget).catch((e) => e);
  assert.equal(error.code, "AI_STEP_LIMIT");
  assert.equal(calls, MAX_STEPS);
  assert.equal(budget.steps, MAX_STEPS + 1);
  await adapter.selectMaintenance(leakContext, urgentDecision);
  assert.equal(calls, MAX_STEPS + 1);
});

test("a full triage run with weather, ticket and acknowledgement stays within the step budget", async () => {
  const { runTriage } = await import("../../src/ai/triage.js");
  const requests = [];
  const adapter = provider(async (_url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body.tool_choice?.function?.name ?? (body.response_format ? "classify" : "acknowledge"));
    if (body.tool_choice?.function?.name === "getCampusWeather")
      return completion(
        {
          tool_calls: [
            {
              id: "w1",
              type: "function",
              function: { name: "getCampusWeather", arguments: JSON.stringify({ schoolId: "uw-tacoma" }) },
            },
          ],
        },
        "tool_calls",
      );
    if (body.tool_choice?.function?.name === "createMaintenanceTicket") return ticketCall();
    if (body.response_format) return completion({ content: JSON.stringify(urgentDecision) }, "stop");
    return completion({ content: "Acknowledged." }, "stop");
  });
  const result = await runTriage(
    adapter,
    {
      begin: async () => ({ lease: "l1", context: leakContext }),
      commit: async (_lease, decision, tool, toolsUsed) => ({
        job: { status: "succeeded" },
        decision,
        ticket: { id: "ticket-1", status: "open" },
        created: Boolean(tool),
        toolsUsed,
      }),
      note: async () => ({}),
    },
    { getWeather: async (schoolId) => ({ schoolId, temperatureF: 40 }) },
  );
  assert.deepEqual(requests, ["getCampusWeather", "classify", "createMaintenanceTicket", "acknowledge"]);
  assert.deepEqual(
    result.toolsUsed.map((item) => item.tool),
    ["getCampusWeather", "createMaintenanceTicket"],
  );
  assert.equal(result.aiGenerated, true);
});
