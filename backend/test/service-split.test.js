import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import { openDatabase, migrateDatabase, migrationPlans, moveWorkflowTables } from "../src/db.js";
import { createUser } from "../src/auth.js";
import { createJobStore, saveSummary } from "../src/ai/jobs.js";
import { maintenanceEligible, traceOf } from "../src/ai/reports.js";
import { createSummary, listSummaries } from "../src/stats.js";
import { callService, remoteAuth } from "../src/services.js";
import { CATEGORIES } from "../src/errors.js";
import { aiSettings, workflowDatabaseURL } from "../../scripts/local-config.mjs";

const reportId = "6590b492-e689-4c02-8973-c23154f5b81e";
const staff = { id: "staff-1", role: "staff", schoolId: "uw-tacoma", department: "facilities" };
const urgentLeak = {
  category: "facilities",
  subcategory: "plumbing",
  sentiment: "negative",
  urgency: "urgent",
  reason: "Active leak beside outlets.",
  needsReview: false,
};

async function tablesOf(db) {
  return (
    await db
      .prepare("SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public'")
      .all()
  )
    .map((row) => row.name)
    .sort();
}

async function memoryDatabase(t, plan) {
  const db = await openDatabase(":memory:", { plan });
  t.after(() => db.close());
  return db;
}

function fakeReports(overrides = {}) {
  const calls = [];
  const snapshot = {
    reportId,
    description: "Water is leaking beside the outlets.",
    category: "facilities",
    rating: 1,
    locationId: "UWT-GWP",
    createdAt: "2026-12-11T10:00:00.000Z",
    schoolId: "uw-tacoma",
    triage: null,
    issue: {
      id: "issue-1",
      status: "open",
      category: "facilities",
      updatedAt: "2026-12-11T10:00:00.000Z",
      manualOverride: false,
    },
    ...overrides,
  };
  return {
    calls,
    async context(id, actor) {
      calls.push(["context", id, actor]);
      return snapshot;
    },
    async apply(id, actor, expected, decision, tool, toolsUsed) {
      calls.push(["apply", id, actor, expected, decision, tool, toolsUsed]);
      return tool ? { ticket: { id: "ticket-1", source: "ai" }, created: true } : { ticket: null, created: false };
    },
  };
}

async function listen(t, app) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { origin: "http://127.0.0.1:" + server.address().port, key: "test-key" };
}

test("migration plans give each service only the tables it owns", async (t) => {
  const workflow = await memoryDatabase(t, "workflow");
  assert.deepEqual(await tablesOf(workflow), [
    "ai_jobs",
    "ai_usage",
    "rate_limits",
    "schema_migrations",
    "weekly_summaries",
  ]);
  const feedback = await memoryDatabase(t, "feedback");
  const feedbackTables = await tablesOf(feedback);
  for (const owned of ["reports", "issues", "tickets", "users", "sessions", "locations", "photos"])
    assert.ok(feedbackTables.includes(owned), owned);
  for (const moved of ["ai_jobs", "ai_usage", "weekly_summaries"])
    assert.ok(!feedbackTables.includes(moved), moved);
  const monolith = await memoryDatabase(t, "monolith");
  const monolithTables = await tablesOf(monolith);
  for (const table of ["reports", "ai_jobs", "ai_usage", "weekly_summaries"])
    assert.ok(monolithTables.includes(table), table);
  assert.deepEqual(
    migrationPlans.feedback.slice(0, migrationPlans.monolith.length),
    migrationPlans.monolith,
  );
  await assert.rejects(openDatabase(":memory:", { plan: "shared" }), /Unknown migration plan/);
});

test("feedback plan upgrades an existing combined database without touching its reports", async (t) => {
  const db = await memoryDatabase(t, "monolith");
  const before = (await db.prepare("SELECT COUNT(*) AS n FROM locations").get()).n;
  await migrateDatabase(db, "feedback");
  await migrateDatabase(db, "feedback");
  const tables = await tablesOf(db);
  assert.ok(!tables.includes("weekly_summaries"));
  assert.ok(!tables.includes("ai_jobs"));
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM locations").get()).n, before);
  const applied = (await db.prepare("SELECT version FROM schema_migrations ORDER BY version").all()).map(
    (row) => row.version,
  );
  assert.deepEqual(applied, [1, 2, 3, 4, 5, 6, 101]);
});

test("job ledger begins from a report snapshot and keeps a lease in its own database", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const reports = fakeReports();
  const jobs = createJobStore(db, 5, reports);
  const { lease, context } = await jobs.begin(reportId, staff);
  assert.match(lease, /^[0-9a-f-]{36}$/);
  assert.deepEqual(context, {
    description: "Water is leaking beside the outlets.",
    category: "facilities",
    rating: 1,
    locationId: "UWT-GWP",
    schoolId: "uw-tacoma",
    time: "2026-12-11T10:00:00.000Z",
  });
  assert.deepEqual(reports.calls[0], ["context", reportId, staff]);
  const row = await db.prepare("SELECT status,attempts FROM ai_jobs WHERE report_id=?").get(reportId);
  assert.deepEqual({ ...row }, { status: "running", attempts: 1 });
  const busy = await jobs.begin(reportId, staff).catch((error) => error);
  assert.equal(busy.code, "AI_RUNNING");
});

test("job ledger refuses staff-reviewed or resolved reports before spending budget", async (t) => {
  const cases = [
    [{ issue: { id: "i", status: "open", updatedAt: "x", manualOverride: true } }, "MANUAL_REVIEW_PROTECTED"],
    [{ triage: JSON.stringify({ source: "staff" }) }, "MANUAL_REVIEW_PROTECTED"],
    [{ issue: { id: "i", status: "resolved", updatedAt: "x", manualOverride: false } }, "AI_STALE_CONTEXT"],
  ];
  for (const [override, code] of cases) {
    const db = await memoryDatabase(t, "workflow");
    const jobs = createJobStore(db, 5, fakeReports(override));
    const error = await jobs.begin(reportId, staff).catch((failure) => failure);
    assert.equal(error.code, code);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM ai_usage").get()).n, 0);
  }
});

test("job ledger enforces the daily AI budget", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const jobs = createJobStore(db, 1, fakeReports());
  await jobs.begin(reportId, staff);
  const second = createJobStore(db, 1, fakeReports({ reportId: "other" }));
  const error = await second.begin("7590b492-e689-4c02-8973-c23154f5b81e", staff).catch((failure) => failure);
  assert.equal(error.status, 429);
  assert.equal(error.code, "AI_BUDGET_LIMIT");
});

test("commit hands the begin snapshot to the feedback service and replays the saved result", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const reports = fakeReports();
  const jobs = createJobStore(db, 5, reports);
  const { lease } = await jobs.begin(reportId, staff);
  const trace = [
    { tool: "getCampusWeather", service: "feedback", args: { schoolId: "uw-tacoma" } },
    { tool: "createMaintenanceTicket", service: "workflow", args: { reason: "Fix the leak." } },
  ];
  const first = await jobs.commit(reportId, staff, lease, urgentLeak, { reason: "Fix the leak." }, trace);
  assert.equal(first.ticket.id, "ticket-1");
  assert.equal(first.job.status, "succeeded");
  assert.deepEqual(first.toolsUsed, trace);
  const [, id, actor, expected, decision, tool, sentTrace] = reports.calls.at(-1);
  assert.equal(id, reportId);
  assert.equal(actor, staff);
  assert.deepEqual(expected, {
    issueId: "issue-1",
    status: "open",
    updatedAt: "2026-12-11T10:00:00.000Z",
    triage: null,
  });
  assert.deepEqual(decision, urgentLeak);
  assert.deepEqual(tool, { reason: "Fix the leak." });
  assert.deepEqual(sentTrace, trace);
  const applyCount = reports.calls.filter(([name]) => name === "apply").length;
  const again = await jobs.commit(reportId, staff, lease, urgentLeak, { reason: "Fix the leak." }, trace);
  assert.equal(again.ticket.id, "ticket-1");
  assert.equal(reports.calls.filter(([name]) => name === "apply").length, applyCount);
});

test("commit flags an eligible decision for review when the model asked for no ticket", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const reports = fakeReports();
  const jobs = createJobStore(db, 5, reports);
  const { lease } = await jobs.begin(reportId, staff);
  const result = await jobs.commit(reportId, staff, lease, urgentLeak, null, []);
  assert.equal(result.decision.needsReview, true);
  assert.equal(reports.calls.at(-1)[4].needsReview, true);
  assert.equal(result.ticket, null);
});

test("commit rejects foreign leases, other actors, failed jobs and malformed traces", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const reports = fakeReports();
  const jobs = createJobStore(db, 5, reports);
  const { lease } = await jobs.begin(reportId, staff);
  const wrongLease = await jobs.commit(reportId, staff, "nope", urgentLeak, null).catch((e) => e);
  assert.equal(wrongLease.code, "AI_STALE_CONTEXT");
  const otherActor = await jobs
    .commit(reportId, { ...staff, id: "staff-2" }, lease, urgentLeak, null)
    .catch((e) => e);
  assert.equal(otherActor.code, "AI_STALE_CONTEXT");
  const badTrace = await jobs
    .commit(reportId, staff, lease, urgentLeak, null, [{ tool: "x", secret: 1 }])
    .catch((e) => e);
  assert.equal(badTrace.status, 400);
  await jobs.note(reportId, staff, lease, "AI_TIMEOUT");
  const afterFailure = await jobs.commit(reportId, staff, lease, urgentLeak, null).catch((e) => e);
  assert.equal(afterFailure.code, "AI_STALE_CONTEXT");
  assert.equal(reports.calls.filter(([name]) => name === "apply").length, 0);
  assert.equal((await jobs.status(reportId)).errorCode, "AI_TIMEOUT");
});

test("enqueue and status only touch the workflow ledger", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const reports = fakeReports();
  const jobs = createJobStore(db, 5, reports);
  assert.equal(await jobs.status(reportId), null);
  await jobs.enqueue(reportId, true);
  assert.equal((await jobs.status(reportId)).status, "queued");
  await jobs.enqueue(reportId, false);
  assert.deepEqual(
    { status: (await jobs.status(reportId)).status, errorCode: (await jobs.status(reportId)).errorCode },
    { status: "disabled", errorCode: "AI_NOT_CONFIGURED" },
  );
  assert.equal(reports.calls.length, 0);
});

test("maintenance eligibility holds exactly for urgent, confident facilities decisions", () => {
  for (const category of CATEGORIES)
    for (const urgency of ["low", "normal", "urgent"])
      for (const needsReview of [false, true])
        assert.equal(
          maintenanceEligible({ category, urgency, needsReview }),
          category === "facilities" && urgency === "urgent" && !needsReview,
          `${category}/${urgency}/${needsReview}`,
        );
});

test("traceOf accepts small tool records and rejects everything else", () => {
  assert.deepEqual(traceOf(undefined), []);
  assert.deepEqual(traceOf(null), []);
  assert.deepEqual(traceOf([{ tool: " getCampusWeather ", service: "feedback", args: { schoolId: "uw-tacoma" } }]), [
    { tool: "getCampusWeather", service: "feedback", args: { schoolId: "uw-tacoma" } },
  ]);
  assert.deepEqual(traceOf([{ tool: "getFeedbackStats" }]), [{ tool: "getFeedbackStats", args: {} }]);
  for (const bad of [
    "getCampusWeather",
    { tool: "x" },
    Array.from({ length: 11 }, () => ({ tool: "x" })),
    [{ service: "feedback" }],
    [{ tool: "x", extra: true }],
    [{ tool: "x", args: [1] }],
    [{ tool: "x", args: "text" }],
    [{ tool: "x", args: { blob: "y".repeat(1001) } }],
    [{ tool: "" }],
  ]) {
    assert.throws(() => traceOf(bad), (error) => error.status === 400, JSON.stringify(bad).slice(0, 60));
  }
});

test("saveSummary validates the trace before storing an AI draft", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const stats = {
    start: "2026-12-04T00:00:00.000Z",
    end: "2026-12-11T00:00:00.000Z",
    category: "facilities",
    reportCount: 1,
    topIssues: [{ id: "issue-1", title: "Leak" }],
  };
  const evidence = { headline: "One urgent leak", points: [{ text: "A leak was reported.", issueIds: ["issue-1"] }] };
  const bad = await saveSummary(db, staff, stats, evidence, "not-a-list").catch((e) => e);
  assert.equal(bad.status, 400);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM weekly_summaries").get()).n, 0);
  const saved = await saveSummary(db, staff, stats, evidence, [{ tool: "getFeedbackStats", service: "feedback" }]);
  assert.deepEqual(saved.toolsUsed, [{ tool: "getFeedbackStats", service: "feedback", args: {} }]);
  assert.equal(saved.aiGenerated, true);
});

test("manual summaries read stats through the injected reader and store them in the workflow database", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const reads = [];
  const stats = {
    start: "2026-12-04T00:00:00.000Z",
    end: "2026-12-11T00:00:00.000Z",
    category: "facilities",
    reportCount: 3,
  };
  const readStats = async (actor, query) => {
    reads.push([actor, query]);
    return stats;
  };
  const summary = await createSummary(
    db,
    staff,
    { content: "  Three facilities reports.  ", start: "2026-12-04", end: "2026-12-11" },
    readStats,
  );
  assert.deepEqual(reads, [[staff, { start: "2026-12-04", end: "2026-12-11" }]]);
  assert.equal(summary.content, "Three facilities reports.");
  assert.equal(summary.source, "staff");
  assert.deepEqual(summary.stats, stats);
  assert.equal((await listSummaries(db, staff, 10, 0)).total, 1);
  for (const input of [{ content: "x", extra: 1 }, {}, { content: "" }, null]) {
    const error = await createSummary(db, staff, input, readStats).catch((e) => e);
    assert.equal(error.status, 400, JSON.stringify(input));
  }
  assert.equal(reads.length, 1);
  const failing = await createSummary(db, staff, { content: "x" }, async () => {
    throw Object.assign(new Error("down"), { status: 503, code: "SERVICE_UNAVAILABLE" });
  }).catch((e) => e);
  assert.equal(failing.code, "SERVICE_UNAVAILABLE");
  assert.equal((await listSummaries(db, staff, 10, 0)).total, 1);
});

test("callService handles empty, invalid, failing and unreachable responses", async (t) => {
  const app = express();
  app.get("/empty", (_req, res) => res.status(204).end());
  app.get("/broken", (_req, res) => res.type("json").send("{not json"));
  app.get("/missing", (_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Gone." } }));
  app.get("/key", (req, res) => res.json({ key: req.get("x-api-key"), auth: req.get("authorization") ?? null }));
  const target = await listen(t, app);
  assert.deepEqual(await callService(target, "/empty"), {});
  const broken = await callService(target, "/broken").catch((e) => e);
  assert.deepEqual([broken.status, broken.code], [502, "SERVICE_ERROR"]);
  const missing = await callService(target, "/missing").catch((e) => e);
  assert.deepEqual([missing.status, missing.code, missing.message], [404, "NOT_FOUND", "Gone."]);
  assert.deepEqual(await callService(target, "/key", { authorization: "Bearer abc" }), {
    key: "test-key",
    auth: "Bearer abc",
  });
  const down = await callService({ origin: "http://127.0.0.1:1", key: "k" }, "/x").catch((e) => e);
  assert.deepEqual([down.status, down.code], [503, "SERVICE_UNAVAILABLE"]);
});

test("remoteAuth resolves the session through the feedback service only when one is sent", async (t) => {
  const seen = [];
  const feedbackApp = express();
  feedbackApp.get("/api/auth/me", (req, res) => {
    seen.push(req.get("authorization"));
    if (req.get("authorization") !== "Bearer good")
      return res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in." } });
    res.json({ user: staff });
  });
  const feedback = await listen(t, feedbackApp);
  const app = express();
  app.use(remoteAuth(feedback));
  app.get("/who", (req, res) => res.json({ user: req.user ?? null }));
  app.use((error, _req, res, _next) => res.status(error.status).json({ code: error.code }));
  const { origin } = await listen(t, app);
  assert.deepEqual(await (await fetch(origin + "/who")).json(), { user: null });
  assert.equal(seen.length, 0);
  const good = await fetch(origin + "/who", { headers: { authorization: "Bearer good" } });
  assert.deepEqual(await good.json(), { user: staff });
  const bad = await fetch(origin + "/who", { headers: { authorization: "Bearer bad" } });
  assert.equal(bad.status, 401);
  assert.deepEqual(await bad.json(), { code: "UNAUTHENTICATED" });
});

test("the workflow database URL is local and never the feedback database", () => {
  const feedback = "postgresql://ufeedback:secret@127.0.0.1:55432/postgres";
  assert.equal(
    workflowDatabaseURL(feedback, undefined),
    "postgresql://ufeedback:secret@127.0.0.1:55432/ufeedback_workflow",
  );
  assert.equal(
    workflowDatabaseURL(feedback, "postgresql://u:p@localhost:5432/wf"),
    "postgresql://u:p@localhost:5432/wf",
  );
  assert.throws(() => workflowDatabaseURL(feedback, feedback), /its own database/);
  assert.throws(
    () => workflowDatabaseURL(feedback, "postgresql://u:p@db.example.com:5432/wf"),
    /local development/,
  );
});

test("AI settings come from the AI service .env, created from .env.example, with shell overrides", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "ufeedback-ai-settings-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(
    join(directory, ".env.example"),
    "AI_MODE=mock\nAI_ENABLED=0\nGROQ_API_KEY=\nGROQ_MODEL=openai/gpt-oss-120b\nGROQ_FALLBACK_MODEL=llama-3.3-70b-versatile\n",
  );
  assert.deepEqual(await aiSettings(directory, {}), {
    AI_MODE: "mock",
    AI_ENABLED: "0",
    GROQ_API_KEY: "",
    GROQ_MODEL: "openai/gpt-oss-120b",
    GROQ_FALLBACK_MODEL: "llama-3.3-70b-versatile",
  });
  assert.match(await readFile(join(directory, ".env"), "utf8"), /AI_MODE=mock/);
  await writeFile(join(directory, ".env"), "AI_MODE=groq\nAI_ENABLED=1\nGROQ_API_KEY=from-file\n");
  const settings = await aiSettings(directory, { AI_MODE: "mock" });
  assert.equal(settings.AI_MODE, "mock");
  assert.equal(settings.GROQ_API_KEY, "from-file");
  assert.equal(settings.GROQ_MODEL, "");
});

test("upgrading a combined database moves workflow rows before the feedback plan drops them", async (t) => {
  const combined = await memoryDatabase(t, "monolith");
  const workflow = await memoryDatabase(t, "workflow");
  const author = await createUser(
    combined,
    {
      username: "summary.author",
      schoolId: "uw-tacoma",
      displayName: "Author",
      role: "staff",
      department: "facilities",
      password: "A-private-test-password",
    },
    { privileged: true },
  );
  await combined
    .prepare(
      `INSERT INTO weekly_summaries(id,start_at,end_at,category,content,stats_json,source,status,created_by,created_at,school_id)
       VALUES ('s1','2026-12-01','2026-12-08','facilities','Kept summary','{}','staff','published',?,'2026-12-08','uw-tacoma')`,
    )
    .run(author.id);
  await combined.prepare("INSERT INTO ai_usage(id,task,created_at) VALUES ('use1','triage','2026-12-11')").run();
  await moveWorkflowTables(combined, workflow);
  await moveWorkflowTables(combined, workflow);
  await migrateDatabase(combined, "feedback");
  assert.equal(
    (await workflow.prepare("SELECT content FROM weekly_summaries WHERE id='s1'").get()).content,
    "Kept summary",
  );
  assert.equal((await workflow.prepare("SELECT COUNT(*) AS n FROM ai_usage").get()).n, 1);
  assert.ok(!(await tablesOf(combined)).includes("weekly_summaries"));
  await moveWorkflowTables(combined, workflow);
  assert.equal((await workflow.prepare("SELECT COUNT(*) AS n FROM weekly_summaries").get()).n, 1);
});

test("service calls forward the original client address so per-user rate limits still apply", async (t) => {
  const seen = [];
  const feedbackApp = express();
  feedbackApp.get("/api/auth/me", (req, res) => {
    seen.push(req.get("x-forwarded-for"));
    res.json({ user: staff });
  });
  feedbackApp.get("/plain", (req, res) => res.json({ forwarded: req.get("x-forwarded-for") ?? null }));
  const feedback = await listen(t, feedbackApp);
  assert.deepEqual(await callService(feedback, "/plain", { forwardedFor: "203.0.113.7" }), {
    forwarded: "203.0.113.7",
  });
  assert.deepEqual(await callService(feedback, "/plain"), { forwarded: null });
  const app = express();
  app.set("trust proxy", 1);
  app.use(remoteAuth(feedback));
  app.get("/who", (req, res) => res.json({ user: req.user ?? null }));
  const { origin } = await listen(t, app);
  await fetch(origin + "/who", {
    headers: { authorization: "Bearer good", "x-forwarded-for": "198.51.100.4" },
  });
  assert.deepEqual(seen, ["198.51.100.4"]);
});

test("the job ledger never holds a workflow transaction while it calls the feedback service", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  let depth = 0;
  const tracked = {
    ...db,
    async transaction(callback) {
      depth++;
      try {
        return await db.transaction(callback);
      } finally {
        depth--;
      }
    },
  };
  const remoteDepths = [];
  const reports = fakeReports();
  const observed = {
    async context(...args) {
      remoteDepths.push(["context", depth]);
      return reports.context(...args);
    },
    async apply(...args) {
      remoteDepths.push(["apply", depth]);
      return reports.apply(...args);
    },
  };
  const jobs = createJobStore(tracked, 5, observed);
  const { lease } = await jobs.begin(reportId, staff);
  const result = await jobs.commit(reportId, staff, lease, urgentLeak, { reason: "Fix the leak." }, []);
  assert.equal(result.job.status, "succeeded");
  await jobs.disable(reportId, staff);
  assert.deepEqual(remoteDepths, [
    ["context", 0],
    ["apply", 0],
    ["context", 0],
  ]);
});

test("a commit whose lease was replaced while the feedback call ran is not recorded as the current job", async (t) => {
  const db = await memoryDatabase(t, "workflow");
  const reports = fakeReports();
  const racing = {
    context: reports.context,
    async apply(...args) {
      await db.prepare("UPDATE ai_jobs SET result_json=? WHERE report_id=?").run(
        JSON.stringify({ lease: "newer", actorId: staff.id }),
        reportId,
      );
      return reports.apply(...args);
    },
  };
  const jobs = createJobStore(db, 5, racing);
  const { lease } = await jobs.begin(reportId, staff);
  const error = await jobs.commit(reportId, staff, lease, urgentLeak, null, []).catch((e) => e);
  assert.equal(error.code, "AI_STALE_CONTEXT");
  assert.equal(JSON.parse((await db.prepare("SELECT result_json FROM ai_jobs WHERE report_id=?").get(reportId)).result_json).lease, "newer");
});
