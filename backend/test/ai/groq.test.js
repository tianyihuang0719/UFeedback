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
