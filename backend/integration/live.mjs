// Explicit opt-in using an isolated local database and a synthetic report.
import assert from "node:assert/strict";
import { withFixture, sample } from "./fixture.js";

await withFixture(true, async ({ request, login, db }) => {
  const token = await login("smoke.facilities", "uw-tacoma", "facilities");
  const { report, issue } = await request("/api/reports", { body: sample, status: 201 });
  const summary = await request("/api/staff/summaries/generate", { token, body: {}, status: 201 });
  assert.equal(summary.source, "ai");
  assert.equal(summary.status, "draft");
  assert.equal(summary.stats.reportCount, 1);
  assert.ok(summary.evidence.points.some((point) => point.issueIds.includes(issue.id)));
  const result = await request("/api/staff/reports/" + report.id + "/ai", { token, body: {} });
  assert.equal(
    result.ticket?.source,
    "ai",
    "The model did not request an eligible maintenance ticket.",
  );
  assert.equal(result.job.status, "succeeded");
  assert.equal(result.job.errorCode, null, "Groq did not acknowledge the actual tool result.");
  const again = await request("/api/staff/issues/" + issue.id + "/tickets", {
    token,
    body: { reason: "Inspect the same leak." },
  });
  assert.equal(again.ticket.id, result.ticket.id);
  assert.equal(again.created, false);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tickets").get()).n, 1);
  console.log(
    "Verified real Groq: getFeedbackStats returned one scoped report; its issue ID appears in the saved draft. createMaintenanceTicket produced one AI ticket, acknowledged by Groq; a repeated request returned the same ID.",
  );
});
