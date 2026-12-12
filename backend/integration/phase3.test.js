import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import sharp from "sharp";
import { withFixture, sample } from "./fixture.js";

test("Phase III through the frontend proxy, API gateway and three independent processes", async (t) => {
  await withFixture(false, async ({ request, login, db, workflowDb, gateway, ports, children, secrets }) => {
    const token = await login("local.facilities", "uw-tacoma", "facilities");
    const other = await login("other.facilities", "uw-bothell", "facilities");
    const dining = await login("local.dining", "uw-tacoma", "dining");
    const { report, issue, trackingToken } = await request("/api/reports", {
      body: sample,
      status: 201,
    });
    const aiPath = "/api/staff/reports/" + report.id + "/ai";
    const detail = "/api/staff/issues/" + issue.id;
    const tracking = { "x-tracking-token": trackingToken };

    await t.test("gateway docs, health, internal keys and public route boundaries", async () => {
      const health = await request("/api/health", { origin: gateway });
      assert.deepEqual(health.services.map((item) => item.service).sort(), [
        "ai",
        "feedback",
        "workflow",
      ]);
      const spec = await request("/openapi.json", { origin: gateway });
      assert.ok(spec.paths["/api/staff/summaries/generate"].post);
      assert.ok(spec.paths["/api/weather"].get);
      assert.equal((await fetch(gateway + "/docs/")).status, 200);
      for (const [name, protectedPath] of [
        ["ai", "/api/staff/summaries/generate"],
        ["feedback", "/api/schools"],
        ["workflow", "/api/staff/summaries"],
      ]) {
        const origin = "http://127.0.0.1:" + ports[name];
        assert.equal((await fetch(origin + "/health")).status, 200);
        assert.equal((await fetch(origin + "/docs/")).status, 200);
        const bad = await request(protectedPath, {
          origin,
          method: name === "ai" ? "POST" : "GET",
          status: 401,
        });
        assert.equal(bad.error.code, "INVALID_SERVICE_KEY");
      }
      await request("/internal/ai/summary-budget", {
        origin: gateway,
        status: 404,
        body: {},
        token,
      });
      assert.equal((await request("/api/meta")).features.aiTriage, true);
    });

    await t.test("each data service owns a separate database", async () => {
      const tables = async (database) =>
        (
          await database
            .prepare("SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public'")
            .all()
        ).map((row) => row.name);
      const feedbackTables = await tables(db);
      const workflowTables = await tables(workflowDb);
      for (const owned of ["reports", "issues", "tickets", "users", "sessions", "locations"]) {
        assert.ok(feedbackTables.includes(owned), "feedback owns " + owned);
        assert.ok(!workflowTables.includes(owned), "workflow must not hold " + owned);
      }
      for (const owned of ["weekly_summaries", "ai_jobs", "ai_usage"]) {
        assert.ok(workflowTables.includes(owned), "workflow owns " + owned);
        assert.ok(!feedbackTables.includes(owned), "feedback must not hold " + owned);
      }
      const names = async (database) =>
        (await database.prepare("SELECT current_database() AS name").get()).name;
      assert.notEqual(await names(db), await names(workflowDb));
      const job = await request("/api/reports/" + report.id, { headers: tracking });
      assert.equal(job.automation.status, "queued");
      assert.equal(
        (await workflowDb.prepare("SELECT status FROM ai_jobs WHERE report_id=?").get(report.id))
          .status,
        "queued",
      );
    });

    await t.test("guest tracking, private multipart upload and download", async () => {
      const path = "/api/reports/" + report.id;
      await request(path, { status: 404 });
      assert.equal((await request(path, { headers: tracking })).report.id, report.id);
      const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } })
        .png()
        .toBuffer();
      const form = new FormData();
      form.set("photo", new Blob([png], { type: "image/png" }), "test.png");
      const photo = await request(path + "/photos", { headers: tracking, body: form, status: 201 });
      await request("/api/photos/" + photo.id, { status: 404 });
      const image = await request("/api/photos/" + photo.id, { headers: tracking });
      assert.equal((await sharp(Buffer.from(image)).metadata()).format, "webp");
    });

    await t.test("weekly draft uses authorized stats and retains the actual evidence", async () => {
      await request("/api/staff/summaries/generate", { body: {}, status: 401 });
      await request("/api/staff/summaries/generate", {
        token: dining,
        body: { category: "facilities" },
        status: 403,
      });
      await request("/api/staff/summaries/generate", { token: other, body: {}, status: 409 });
      const summary = await request("/api/staff/summaries/generate", {
        token,
        body: {},
        status: 201,
      });
      assert.equal(summary.stats.reportCount, 1);
      assert.equal(summary.status, "draft");
      assert.equal(summary.source, "ai");
      assert.equal(summary.aiGenerated, true);
      assert.equal(summary.toolsUsed[0].tool, "getFeedbackStats");
      assert.deepEqual(summary.evidence.points[0].issueIds, [issue.id]);
      assert.ok(
        (await request("/api/staff/summaries", { token })).items.some(
          (row) => row.id === summary.id,
        ),
      );
      const stored = await workflowDb
        .prepare("SELECT source, evidence_json FROM weekly_summaries WHERE id=?")
        .get(summary.id);
      assert.equal(stored.source, "ai");
      assert.equal(JSON.parse(stored.evidence_json).toolsUsed[0].tool, "getFeedbackStats");
      const manual = await request("/api/staff/summaries", {
        token,
        body: { content: "Staff-written weekly summary." },
        status: 201,
      });
      assert.equal(manual.source, "staff");
      assert.equal(manual.stats.reportCount, 1);
      const published = await request("/api/staff/summaries/" + manual.id + "/publish", {
        token,
        body: {},
      });
      assert.equal(published.status, "published");
      await request("/api/staff/summaries", {
        token,
        body: { content: "x", unexpected: true },
        status: 400,
      });
    });

    await t.test(
      "tool authorization, repeated ticket requests, history and manual overrides",
      async () => {
        await request(aiPath, { token: other, body: {}, status: 404 });
        await request(aiPath, { token: dining, body: {}, status: 403 });
        const first = await request(aiPath, { token, body: {} });
        const second = await request(aiPath, { token, body: {} });
        assert.equal(first.ticket.source, "ai");
        assert.equal(first.aiGenerated, true);
        assert.deepEqual(
          first.toolsUsed.map((item) => item.tool),
          ["getCampusWeather", "createMaintenanceTicket"],
        );
        assert.equal(second.ticket.id, first.ticket.id);
        assert.equal(second.job.errorCode, null);
        const issueDetail = await request(detail, { token });
        assert.equal(issueDetail.tickets.length, 1);
        assert.equal(issueDetail.history.filter((row) => row.event === "ticket_created").length, 1);
        await request("/api/staff/reports/" + report.id + "/triage", {
          token,
          body: { ...first.decision, urgency: "normal" },
        });
        const blocked = await request(aiPath, { token, body: {}, status: 409 });
        assert.equal(blocked.error.code, "MANUAL_REVIEW_PROTECTED");
        assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM tickets").get()).n, 1);
        const ledger = await workflowDb
          .prepare("SELECT status, result_json FROM ai_jobs WHERE report_id=?")
          .get(report.id);
        assert.equal(ledger.status, "succeeded");
        assert.equal(JSON.parse(ledger.result_json).result.ticket.id, first.ticket.id);
        const triage = JSON.parse(
          (await db.prepare("SELECT triage_json FROM reports WHERE id=?").get(report.id)).triage_json,
        );
        assert.equal(triage.source, "staff");
      },
    );

    await t.test("internal report APIs reject callers without the service key or staff session", async () => {
      const origin = "http://127.0.0.1:" + ports.feedback;
      const path = "/internal/ai/reports/" + report.id + "/context";
      const noKey = await request(path, { origin, token, body: {}, status: 401 });
      assert.equal(noKey.error.code, "INVALID_SERVICE_KEY");
      await request(path, {
        origin,
        body: {},
        headers: { "x-api-key": secrets.feedback },
        status: 401,
      });
      const context = await request(path, {
        origin,
        token,
        body: {},
        headers: { "x-api-key": secrets.feedback },
      });
      assert.equal(context.reportId, report.id);
      assert.equal(context.schoolId, "uw-tacoma");
      const apply = await request("/internal/ai/reports/" + report.id + "/apply", {
        origin,
        token,
        headers: { "x-api-key": secrets.feedback },
        body: {
          expected: { issueId: issue.id, status: "open", updatedAt: "stale", triage: null },
          decision: {
            category: "facilities",
            subcategory: "plumbing",
            urgency: "urgent",
            sentiment: "negative",
            reason: "Stale replay",
            needsReview: false,
          },
          toolsUsed: [{ tool: "getCampusWeather", args: {} }],
        },
        status: 409,
      });
      assert.equal(apply.error.code, "AI_STALE_CONTEXT");
      const workflowOrigin = "http://127.0.0.1:" + ports.workflow;
      const badId = await request("/internal/jobs/not-a-report", {
        origin: workflowOrigin,
        headers: { "x-api-key": secrets.workflow },
        status: 400,
      });
      assert.equal(badId.error.code, "INVALID_FIELD");
    });

    await t.test(
      "overlapping triage and a staff edit cannot commit stale model output",
      async () => {
        const saved = await request("/api/reports", { body: sample, status: 201 });
        const origin = "http://127.0.0.1:" + ports.workflow;
        const internal = { origin, token, headers: { "x-api-key": secrets.workflow } };
        const prefix = "/internal/ai/reports/" + saved.report.id;
        const { lease } = await request(prefix + "/begin", { ...internal, body: {} });
        const busy = await request(prefix + "/begin", { ...internal, body: {}, status: 409 });
        assert.equal(busy.error.code, "AI_RUNNING");
        await request("/api/staff/issues/" + saved.issue.id, {
          method: "PATCH",
          token,
          body: { title: "Staff checked this report" },
        });
        const conflict = await request(prefix + "/createMaintenanceTicket", {
          ...internal,
          status: 409,
          body: {
            lease,
            tool: { reason: "Inspect the leak." },
            decision: {
              category: "facilities",
              subcategory: "plumbing",
              urgency: "urgent",
              sentiment: "negative",
              reason: "Active leak",
              needsReview: false,
            },
          },
        });
        assert.equal(conflict.error.code, "AI_STALE_CONTEXT");
        assert.equal(
          (await request("/api/staff/issues/" + saved.issue.id, { token })).tickets.length,
          0,
        );
      },
    );

    await t.test(
      "AI outage leaves submission, tracking and manual processing available",
      async () => {
        const ai = children.get("ai");
        const stopped = once(ai, "exit");
        ai.send("shutdown");
        await stopped;
        assert.equal((await request("/api/meta")).features.aiTriage, false);
        const down = await request("/api/staff/summaries/generate", {
          token,
          body: {},
          status: 502,
        });
        assert.equal(down.error.code, "BAD_GATEWAY");
        const saved = await request("/api/reports", {
          body: { ...sample, description: "Synthetic test: noisy classroom vent." },
          status: 201,
        });
        const tracked = await request("/api/reports/" + saved.report.id, {
          headers: { "x-tracking-token": saved.trackingToken },
        });
        assert.equal(tracked.report.id, saved.report.id);
        const updated = await request("/api/staff/issues/" + saved.issue.id + "/status", {
          token,
          body: { status: "acknowledged" },
        });
        assert.equal(updated.status, "acknowledged");
      },
    );

    await t.test(
      "workflow outage leaves submission, tracking and the staff inbox available",
      async () => {
        const workflow = children.get("workflow");
        const stopped = once(workflow, "exit");
        workflow.send("shutdown");
        await stopped;
        const down = await request("/api/staff/summaries", { token, status: 502 });
        assert.equal(down.error.code, "BAD_GATEWAY");
        assert.match(down.error.message, /workflow service/);
        const saved = await request("/api/reports", {
          body: { ...sample, description: "Synthetic test: flickering hallway light." },
          status: 201,
        });
        const tracked = await request("/api/reports/" + saved.report.id, {
          headers: { "x-tracking-token": saved.trackingToken },
        });
        assert.equal(tracked.report.id, saved.report.id);
        assert.equal(tracked.automation, null);
        const inbox = await request("/api/staff/issues", { token });
        assert.ok(inbox.items.some((item) => item.id === saved.issue.id));
        const health = await request("/api/health", { origin: gateway, status: 503 });
        assert.equal(
          health.services.find((item) => item.service === "workflow").status,
          "unavailable",
        );
      },
    );
  });
});
