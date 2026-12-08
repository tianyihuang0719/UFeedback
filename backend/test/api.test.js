import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { createApp } from "../src/app.js";
import { openDatabase, seedLocations } from "../src/db.js";
import { createSession, createUser, hashToken } from "../src/auth.js";
import { createReport, trackReport } from "../src/domain.js";
const sample = {
  locationId: "UWT-GWP",
  category: "facilities",
  rating: 2,
  description: "The heater is broken and the classroom is very cold.",
  anonymous: true,
};
async function fixture(t, options = {}) {
  const db = await openDatabase(":memory:");
  await seedLocations(db);
  const actors = {};
  for (const [name, role, department] of [
    ["admin", "admin", undefined],
    ["facilities", "staff", "facilities"],
    ["dining", "staff", "dining"],
    ["student", "student", undefined],
  ]) {
    const user = await createUser(
      db,
      {
        email: `${name}@example.test`,
        displayName: name,
        password: "A-test-password-123!",
        role,
        department,
      },
      {
        privileged: true,
      },
    );
    actors[name] = {
      ...user,
      token: (await createSession(db, user.id)).token,
    };
  }
  const app = createApp({
    db,
    logger: {
      error() {},
    },
    ...options,
  });
  const server = await new Promise((resolve) => {
    const value = app.listen(0, "127.0.0.1", () => resolve(value));
  });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(
    path,
    { method = "GET", body, actor, tracking, headers = {}, raw } = {},
  ) {
    if (actor)
      headers.Authorization = `Bearer ${actors[actor]?.token || actor}`;
    if (tracking) headers["X-Tracking-Token"] = tracking;
    if (body !== undefined || raw !== undefined)
      headers["Content-Type"] = "application/json";
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const payload = await response.text();
    return {
      status: response.status,
      body: payload ? JSON.parse(payload) : null,
      headers: response.headers,
    };
  }
  return {
    db,
    request,
    actors,
  };
}
test("real HTTP workflow: anonymous feedback, review, ticket, acknowledgement and resolution", async (t) => {
  const { request, db } = await fixture(t);
  const submitted = await request("/api/reports", {
    method: "POST",
    body: sample,
  });
  assert.equal(submitted.status, 201);
  assert.equal(submitted.body.issue.reviewStatus, "needs_review");
  assert.equal(submitted.body.report.triage, null);
  const { report, issue, trackingToken } = submitted.body;
  const triaged = await request(`/api/staff/reports/${report.id}/triage`, {
    method: "POST",
    actor: "facilities",
    body: {
      category: "facilities",
      subcategory: "heating",
      sentiment: "negative",
      urgency: "urgent",
      reason:
        "Heating failure in an occupied classroom needs prompt maintenance.",
      needsReview: false,
    },
  });
  assert.equal(triaged.status, 200);
  assert.equal(triaged.body.triage.source, "staff");
  const ticket = await request(`/api/staff/issues/${issue.id}/tickets`, {
    method: "POST",
    actor: "facilities",
    body: {
      reason: "Send a technician to inspect the heater.",
    },
  });
  assert.equal(ticket.status, 201);
  assert.equal(ticket.body.ticket.urgency, "urgent");
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}/status`, {
        method: "POST",
        actor: "facilities",
        body: {
          status: "acknowledged",
          message: "A technician has been assigned.",
        },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}/status`, {
        method: "POST",
        actor: "facilities",
        body: {
          status: "resolved",
          message: "The heater has been repaired.",
        },
      })
    ).status,
    200,
  );
  const tracked = await request(`/api/reports/${report.id}`, {
    tracking: trackingToken,
  });
  assert.equal(tracked.status, 200);
  assert.equal(tracked.body.issue.status, "resolved");
  assert.equal(tracked.body.updates.length, 2);
  assert.deepEqual(
    tracked.body.timeline.map((entry) => entry.toStatus),
    ["open", "acknowledged", "resolved"],
  );
  assert.equal(
    (
      await db
        .prepare("SELECT status FROM tickets WHERE id = ?")
        .get(ticket.body.ticket.id)
    ).status,
    "resolved",
  );
});
test("registration, real password login, expiry and logout revoke sessions", async (t) => {
  const { request, db } = await fixture(t);
  const registered = await request("/api/auth/register", {
    method: "POST",
    body: {
      username: "New",
      schoolId: "uw-tacoma",
      password: "A-new-password-123!",
      displayName: "New student",
    },
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.role, "student");
  assert.equal(registered.body.user.username, "new");
  const stored = await db
    .prepare("SELECT password_hash FROM users WHERE id = ?")
    .get(registered.body.user.id);
  assert.match(stored.password_hash, /^scrypt\$/);
  assert.equal(JSON.stringify(registered.body).includes("password"), false);
  assert.equal(
    (
      await request("/api/auth/login", {
        method: "POST",
        body: {
          username: "new",
          password: "incorrect-password",
        },
      })
    ).status,
    401,
  );
  const loggedIn = await request("/api/auth/login", {
    method: "POST",
    body: {
      username: "new",
      password: "A-new-password-123!",
    },
  });
  assert.equal(loggedIn.status, 200);
  const token = loggedIn.body.token;
  assert.equal(
    (
      await request("/api/auth/me", {
        actor: token,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request("/api/auth/logout", {
        method: "POST",
        actor: token,
      })
    ).status,
    204,
  );
  assert.equal(
    (
      await request("/api/auth/me", {
        actor: token,
      })
    ).status,
    401,
  );
  await db
    .prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?")
    .run("2000-01-01T00:00:00.000Z", hashToken(registered.body.token));
  assert.equal(
    (
      await request("/api/auth/me", {
        actor: registered.body.token,
      })
    ).status,
    401,
  );
});
test("students cannot self-promote and staff are restricted to their department", async (t) => {
  const { request } = await fixture(t);
  const elevated = await request("/api/auth/register", {
    method: "POST",
    body: {
      username: "hacker",
      schoolId: "uw-tacoma",
      displayName: "Test",
      password: "Some-password-123!",
      role: "admin",
    },
  });
  assert.equal(elevated.status, 400);
  assert.equal((await request("/api/staff/issues")).status, 401);
  assert.equal(
    (
      await request("/api/staff/issues", {
        actor: "student",
      })
    ).status,
    403,
  );
  const created = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  assert.equal(
    (
      await request(`/api/staff/issues/${created.issue.id}`, {
        actor: "dining",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request("/api/staff/issues", {
        actor: "dining",
      })
    ).body.total,
    0,
  );
  assert.equal(
    (
      await request("/api/staff/issues", {
        actor: "facilities",
      })
    ).body.total,
    1,
  );
  assert.equal(
    (
      await request(`/api/staff/issues/${created.issue.id}`, {
        method: "PATCH",
        actor: "facilities",
        body: {
          category: "dining",
        },
      })
    ).status,
    403,
  );
});
test("anonymous identity is hidden from staff and tracking requires ownership or a capability", async (t) => {
  const { request, actors, db } = await fixture(t);
  const result = await request("/api/reports", {
    method: "POST",
    actor: "student",
    body: sample,
  });
  const { report, issue, trackingToken } = result.body;
  const detail = (
    await request(`/api/staff/issues/${issue.id}`, {
      actor: "admin",
    })
  ).body;
  assert.equal(detail.reports[0].reporter, null);
  assert.equal(Object.hasOwn(detail.reports[0], "userId"), false);
  assert.equal(
    JSON.stringify(detail.reports).includes(actors.student.email),
    false,
  );
  assert.equal(JSON.stringify(detail).includes(actors.student.id), false);
  assert.equal((await request(`/api/reports/${report.id}`)).status, 404);
  assert.equal(
    (
      await request(`/api/reports/${report.id}`, {
        actor: "dining",
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request(`/api/reports/${report.id}`, {
        actor: "student",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(`/api/reports/${report.id}`, {
        tracking: trackingToken,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(`/api/reports/${report.id}`, {
        tracking: "x".repeat(43),
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request("/api/my/reports", {
        actor: "student",
      })
    ).body.total,
    1,
  );
  const stored = await db
    .prepare("SELECT tracking_hash FROM reports WHERE id = ?")
    .get(report.id);
  assert.notEqual(stored.tracking_hash, trackingToken);
  assert.equal(stored.tracking_hash, hashToken(trackingToken));
  assert.equal(
    (
      await request("/api/reports", {
        method: "POST",
        body: {
          ...sample,
          anonymous: false,
        },
      })
    ).status,
    401,
  );
});
test("ticket creation is idempotent and cancellation preserves history", async (t) => {
  const { request, db } = await fixture(t);
  const { issue } = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  const create = () =>
    request(`/api/staff/issues/${issue.id}/tickets`, {
      method: "POST",
      actor: "facilities",
      body: {
        reason: "Inspect heater.",
      },
    });
  const results = await Promise.all([create(), create()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 201]);
  assert.equal(results[0].body.ticket.id, results[1].body.ticket.id);
  const ticketId = results[0].body.ticket.id;
  assert.equal(
    (
      await request(`/api/staff/tickets/${ticketId}/cancel`, {
        method: "POST",
        actor: "dining",
        body: {
          reason: "Wrong department.",
        },
      })
    ).status,
    403,
  );
  const cancelled = await request(`/api/staff/tickets/${ticketId}/cancel`, {
    method: "POST",
    actor: "facilities",
    body: {
      reason: "Created by mistake.",
    },
  });
  assert.equal(cancelled.body.status, "cancelled");
  const recreated = await create();
  assert.equal(recreated.status, 201);
  assert.notEqual(recreated.body.ticket.id, ticketId);
  assert.equal(
    (
      await db
        .prepare("SELECT COUNT(*) AS n FROM tickets WHERE issue_id = ?")
        .get(issue.id)
    ).n,
    2,
  );
  assert.equal(
    (
      await db
        .prepare(
          "SELECT COUNT(*) AS n FROM status_history WHERE event = 'ticket_cancelled'",
        )
        .get()
    ).n,
    1,
  );
});
test("status transitions are validated, ticket status follows reopen, cancelled tickets stay cancelled", async (t) => {
  const { request, db } = await fixture(t);
  const { issue } = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  const status = (value) =>
    request(`/api/staff/issues/${issue.id}/status`, {
      method: "POST",
      actor: "facilities",
      body: {
        status: value,
      },
    });
  assert.equal((await status("resolved")).status, 409);
  const first = (
    await request(`/api/staff/issues/${issue.id}/tickets`, {
      method: "POST",
      actor: "facilities",
      body: {
        reason: "Inspect heater.",
      },
    })
  ).body.ticket;
  await request(`/api/staff/tickets/${first.id}/cancel`, {
    method: "POST",
    actor: "facilities",
    body: {
      reason: "Undo.",
    },
  });
  const second = (
    await request(`/api/staff/issues/${issue.id}/tickets`, {
      method: "POST",
      actor: "facilities",
      body: {
        reason: "Recreate.",
      },
    })
  ).body.ticket;
  await status("acknowledged");
  await status("resolved");
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}/tickets`, {
        method: "POST",
        actor: "facilities",
        body: {
          reason: "Duplicate.",
        },
      })
    ).status,
    409,
  );
  await status("open");
  assert.equal(
    (await db.prepare("SELECT status FROM tickets WHERE id = ?").get(first.id))
      .status,
    "cancelled",
  );
  assert.equal(
    (await db.prepare("SELECT status FROM tickets WHERE id = ?").get(second.id))
      .status,
    "open",
  );
});
test("input validation, malformed JSON and parameterized storage", async (t) => {
  const { request, db } = await fixture(t);
  for (const bad of [
    {
      ...sample,
      rating: "2",
    },
    {
      ...sample,
      rating: 0,
    },
    {
      ...sample,
      rating: 6,
    },
    {
      ...sample,
      anonymous: "false",
    },
    {
      ...sample,
      category: "invalid",
    },
    {
      ...sample,
      locationId: "x' OR 1=1 --",
    },
    {
      ...sample,
      role: "admin",
    },
    {
      ...sample,
      description: "x",
    },
  ])
    assert.equal(
      (
        await request("/api/reports", {
          method: "POST",
          body: bad,
        })
      ).status,
      400,
    );
  assert.equal(
    (
      await request("/api/reports", {
        method: "POST",
        raw: '{"bad":',
      })
    ).body.error.code,
    "INVALID_JSON",
  );
  assert.equal(
    (
      await request("/api/reports", {
        method: "POST",
        body: {
          ...sample,
          description: "x".repeat(40000),
        },
      })
    ).status,
    413,
  );
  const description = "The heater won't start. '); DROP TABLE users; --";
  const created = await request("/api/reports", {
    method: "POST",
    body: {
      ...sample,
      description,
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.report.description, description);
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM users").get()).n,
    4,
  );
  assert.equal(
    (
      await request("/api/staff/issues?limit=0", {
        actor: "admin",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/staff/issues?offset=-1", {
        actor: "admin",
      })
    ).status,
    400,
  );
});
test("PostgreSQL persists reports, accounts and sessions across database reopen", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "ufeedback-db-"));
  t.after(() => {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep));
    rmSync(directory, {
      recursive: true,
      force: true,
    });
  });
  const path = join(directory, "postgres");
  let db = await openDatabase(path);
  await seedLocations(db);
  const user = await createUser(db, {
    username: "persist",
    schoolId: "uw-tacoma",
    password: "Persistent-password!",
    displayName: "Persist",
  });
  const token = (await createSession(db, user.id)).token;
  const submitted = await createReport(db, sample, user);
  await db.close();
  db = await openDatabase(path);
  assert.equal(
    (await db.prepare("SELECT username FROM users WHERE id = ?").get(user.id))
      .username,
    "persist",
  );
  assert.equal(
    (
      await db
        .prepare("SELECT user_id FROM sessions WHERE token_hash = ?")
        .get(hashToken(token))
    ).user_id,
    user.id,
  );
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM locations").get()).n,
    274,
  );
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM schema_migrations").get()).n,
    6,
  );
  const tracked = await trackReport(
    db,
    submitted.report.id,
    null,
    submitted.trackingToken,
  );
  assert.equal(tracked.report.description, sample.description);
  assert.equal(tracked.issue.status, "open");
  await db.close();
});
test("statistics use actual stored ratings, a half-open UTC range and department scope", async (t) => {
  const { request, db } = await fixture(t);
  const first = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  const second = (
    await request("/api/reports", {
      method: "POST",
      body: {
        ...sample,
        rating: 4,
      },
    })
  ).body;
  const third = (
    await request("/api/reports", {
      method: "POST",
      body: {
        ...sample,
        category: "dining",
        rating: 5,
      },
    })
  ).body;
  await db
    .prepare("UPDATE reports SET created_at = ? WHERE id = ?")
    .run("2026-10-20T00:00:00.000Z", first.report.id);
  await db
    .prepare("UPDATE reports SET created_at = ? WHERE id = ?")
    .run("2026-10-21T12:00:00.000Z", second.report.id);
  await db
    .prepare("UPDATE reports SET created_at = ? WHERE id = ?")
    .run("2026-10-22T00:00:00.000Z", third.report.id);
  const range = "?start=2026-10-20&end=2026-10-22";
  const stats = await request(`/api/staff/stats${range}`, {
    actor: "admin",
  });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.reportCount, 2);
  assert.equal(stats.body.issueCount, 2);
  assert.equal(stats.body.averageRating, 3);
  assert.equal(stats.body.topIssues.length, 2);
  assert.equal(
    (
      await request(`/api/staff/stats${range}`, {
        actor: "dining",
      })
    ).body.reportCount,
    0,
  );
  assert.equal(
    (
      await request(`/api/staff/stats${range}&category=dining`, {
        actor: "facilities",
      })
    ).status,
    403,
  );
  for (const invalid of [
    "?start=bad",
    "?start=2026-02-30",
    "?start=2026-10-22&end=2026-10-20",
    "?start=2020-01-01&end=2026-01-01",
  ]) {
    assert.equal(
      (
        await request(`/api/staff/stats${invalid}`, {
          actor: "admin",
        })
      ).status,
      400,
    );
  }
});
test("summaries retain a stats snapshot, start as staff drafts and require scoped publication", async (t) => {
  const { request } = await fixture(t);
  await request("/api/reports", {
    method: "POST",
    body: sample,
  });
  const created = await request("/api/staff/summaries", {
    method: "POST",
    actor: "facilities",
    body: {
      content: "One heating issue needs attention.",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.status, "draft");
  assert.equal(created.body.source, "staff");
  assert.equal(created.body.stats.reportCount, 1);
  const id = created.body.id;
  assert.equal(
    (
      await request(`/api/staff/summaries/${id}/publish`, {
        method: "POST",
        actor: "dining",
      })
    ).status,
    403,
  );
  const published = await request(`/api/staff/summaries/${id}/publish`, {
    method: "POST",
    actor: "facilities",
  });
  assert.equal(published.body.status, "published");
  await request("/api/reports", {
    method: "POST",
    body: sample,
  });
  const summaries = await request("/api/staff/summaries", {
    actor: "facilities",
  });
  assert.equal(summaries.body.items[0].stats.reportCount, 1);
  assert.equal(
    (
      await request("/api/staff/summaries", {
        actor: "dining",
      })
    ).body.total,
    0,
  );
});
test("auth rate limiting cannot be bypassed by spoofing X-Forwarded-For", async (t) => {
  const { request } = await fixture(t, {
    authLimit: 2,
  });
  const attempt = (n) =>
    request("/api/auth/login", {
      method: "POST",
      headers: {
        "X-Forwarded-For": `192.0.2.${n}`,
      },
      body: {
        username: "nobody",
        password: "wrong-password",
      },
    });
  assert.equal((await attempt(1)).status, 401);
  assert.equal((await attempt(2)).status, 401);
  const limited = await attempt(3);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
});
test("unapproved browser origins cannot create data", async (t) => {
  const { request, db } = await fixture(t);
  const denied = await request("/api/reports", {
    method: "POST",
    headers: {
      Origin: "https://unapproved.example",
    },
    body: sample,
  });
  assert.equal(denied.status, 403);
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM reports").get()).n,
    0,
  );
  const allowed = await request("/api/locations", {
    headers: {
      Origin: "http://localhost:5173",
    },
  });
  assert.equal(
    allowed.headers.get("access-control-allow-origin"),
    "http://localhost:5173",
  );
  assert.equal(allowed.headers.get("cache-control"), "no-store");
  const loopback = await request("/api/locations", {
    headers: {
      Origin: "http://127.0.0.1:5173",
    },
  });
  assert.equal(loopback.status, 200);
  assert.equal(
    loopback.headers.get("access-control-allow-origin"),
    "http://127.0.0.1:5173",
  );
});
test("admin transfers clear incompatible assignments and immediately change department access", async (t) => {
  const { request, actors } = await fixture(t);
  const { issue } = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}`, {
        method: "PATCH",
        actor: "facilities",
        body: {
          assigneeId: actors.dining.id,
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}`, {
        method: "PATCH",
        actor: "facilities",
        body: {
          assigneeId: actors.facilities.id,
        },
      })
    ).status,
    200,
  );
  const transferred = await request(`/api/staff/issues/${issue.id}`, {
    method: "PATCH",
    actor: "admin",
    body: {
      category: "dining",
    },
  });
  assert.equal(transferred.status, 200);
  assert.equal(transferred.body.assigneeId, null);
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}`, {
        actor: "facilities",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}`, {
        actor: "dining",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}/tickets`, {
        method: "POST",
        actor: "dining",
        body: {
          reason: "Not maintenance.",
        },
      })
    ).status,
    409,
  );
});

test("report CRUD validates owner access and soft-archives from active views", async (t) => {
  const { request, actors } = await fixture(t);
  const created = await request("/api/reports", {
    method: "POST",
    actor: "student",
    body: {
      ...sample,
      anonymous: false,
    },
  });
  assert.equal(created.status, 201);
  const { report, issue, trackingToken } = created.body;
  const path = `/api/reports/${report.id}`;

  assert.equal(
    (await request(path, { method: "PATCH", actor: "admin", body: { rating: 4 } }))
      .status,
    404,
  );
  assert.equal(
    (await request(path, { method: "PATCH", actor: "student", body: { rating: 6 } }))
      .status,
    400,
  );
  const updated = await request(path, {
    method: "PATCH",
    actor: "student",
    body: { description: "The heater now works.", rating: 4 },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.report.description, "The heater now works.");
  assert.equal(updated.body.report.rating, 4);
  assert.ok(updated.body.report.updatedAt >= report.createdAt);
  const capabilityUpdate = await request(path, {
    method: "PATCH",
    tracking: trackingToken,
    body: { rating: 3 },
  });
  assert.equal(capabilityUpdate.status, 200);
  assert.equal(capabilityUpdate.body.report.rating, 3);

  assert.equal(
    (await request(path, { method: "DELETE", actor: "admin" })).status,
    404,
  );
  const archived = await request(path, { method: "DELETE", actor: "student" });
  assert.equal(archived.status, 200);
  assert.ok(archived.body.report.archivedAt);
  assert.equal(
    (
      await request(path, {
        method: "DELETE",
        tracking: trackingToken,
      })
    ).body.report.archivedAt,
    archived.body.report.archivedAt,
  );
  assert.equal(
    (
      await request("/api/my/reports", { actor: "student" })
    ).body.total,
    0,
  );
  assert.equal(
    (await request(path, { tracking: trackingToken })).status,
    404,
  );
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}`, {
        actor: "facilities",
      })
    ).body.reports[0].archivedAt,
    archived.body.report.archivedAt,
  );
  assert.equal(
    (
      await request(`/api/staff/issues/${issue.id}`, {
        actor: "facilities",
      })
    ).body.reportCount,
    0,
  );
  const history = (
    await request(`/api/staff/issues/${issue.id}`, {
      actor: "facilities",
    })
  ).body.history;
  assert.equal(
    history.find((entry) => entry.event === "report_archived").actorId,
    actors.student.id,
  );
  assert.equal(
    (
      await request("/api/staff/issues", {
        actor: "facilities",
      })
    ).body.total,
    0,
  );
});

test("archiving an anonymous report records the event without its submitter ID", async (t) => {
  const { request } = await fixture(t);
  const created = await request("/api/reports", {
    method: "POST",
    actor: "student",
    body: sample,
  });
  assert.equal(created.status, 201);
  const { report, issue } = created.body;

  const archived = await request(`/api/reports/${report.id}`, {
    method: "DELETE",
    actor: "student",
  });
  assert.equal(archived.status, 200);

  const history = (
    await request(`/api/staff/issues/${issue.id}`, {
      actor: "facilities",
    })
  ).body.history;
  const archiveEvent = history.find(
    (entry) => entry.event === "report_archived",
  );
  assert.ok(archiveEvent);
  assert.equal(archiveEvent.actorId, null);
});
