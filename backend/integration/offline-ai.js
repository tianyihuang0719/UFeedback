import assert from "node:assert/strict";
import { createAIApp } from "../ai-service/app.js";
import { createGroqProvider } from "../ai-service/groq.js";
import { listen } from "../src/services.js";

async function modelFixture(url, options) {
  assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
  const { messages, tools } = JSON.parse(options.body);
  let content, calls;
  if (tools) {
    const name = tools[0].function.name;
    const args =
      name === "createMaintenanceTicket"
        ? { reason: "Repair the reported leak." }
        : name === "getCampusWeather"
          ? { schoolId: "uw-tacoma" }
          : {};
    calls = [
      { type: "function", id: "fixture-call", function: { name, arguments: JSON.stringify(args) } },
    ];
  } else {
    const result = messages.find((m) => m.role === "tool");
    if (result) {
      assert.equal(result.tool_call_id, "fixture-call");
      const data = JSON.parse(result.content);
      if (data.topIssues) {
        content = JSON.stringify({
          headline: "Facility concerns",
          points: [
            { text: "The reported leak needs attention.", issueIds: [data.topIssues[0].id] },
          ],
        });
      } else if (data.schoolId && ("temperatureF" in data || data.unavailable)) {
        content = JSON.stringify({
          category: "facilities",
          subcategory: "plumbing",
          sentiment: "negative",
          urgency: "urgent",
          reason: "An active flood requires repair.",
          needsReview: false,
        });
      } else {
        content = JSON.stringify({ received: Boolean(data.id) });
      }
    } else
      content = JSON.stringify({
        category: "facilities",
        subcategory: "plumbing",
        sentiment: "negative",
        urgency: "urgent",
        reason: "An active flood requires repair.",
        needsReview: false,
      });
  }
  return Response.json({
    id: "offline-fixture",
    choices: [
      {
        finish_reason: calls ? "tool_calls" : "stop",
        message: {
          role: "assistant",
          content: content || null,
          ...(calls ? { tool_calls: calls } : {}),
        },
      },
    ],
  });
}
listen(createAIApp({ provider: createGroqProvider({ fetcher: modelFixture, log() {} }) }), "ai");
