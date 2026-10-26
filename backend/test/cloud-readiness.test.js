import test from "node:test";
import assert from "node:assert/strict";
import { openDatabase, seedLocations, transaction } from "../src/db.js";
import { createUser, createSession } from "../src/auth.js";
import { createApp } from "../src/app.js";
import { createReport, createTicket, changeStatus } from "../src/domain.js";
import { createStorage } from "../src/storage.js";
import { assertDedicatedDatabase } from "../src/deployment.js";
const password = "Private-test-password-123!";
const sample = {
  locationId: "GWP320",
  category: "facilities",
  rating: 2,
  description: "Broken classroom heating",
  anonymous: true,
};
async function setup(t) {
  const db = await openDatabase(":memory:");
  await seedLocations(db);
  const users = {};
  for (const [name, school, role] of [
    ["admin", "uw-tacoma", "admin"],
    ["student", "uw-tacoma", "student"],
    ["otheradmin", "demo-university", "admin"],
    ["otherstudent", "demo-university", "student"],
  ]) {
    const user = await createUser(
      db,
      { username: name, schoolId: school, displayName: name, password, role },
      { privileged: true },
    );
    users[name] = { ...user, ...(await createSession(db, user.id)) };
  }
  const servers = [];
  async function client(authLimit = 100) {
    const app = createApp({ db, env: {}, authLimit, logger: { error() {} } });
    const server = await new Promise((resolve) => {
      const server = app.listen(0, "127.0.0.1", () => resolve(server));
    });
    servers.push(server);
    return async (path, { method = "GET", body, user } = {}) => {
      const response = await fetch(
        `http://127.0.0.1:${server.address().port}/api${path}`,
        {
          method,
          headers: {
            ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      return {
        status: response.status,
        body: response.status === 204 ? null : await response.json(),
      };
    };
  }
  t.after(async () => {
    for (const server of servers)
      await new Promise((resolve) => server.close(resolve));
    await db.close();
  });
  return { db, users, request: await client(), client };
}
test("school selection fixes account scope; cross-school staff cannot read or mutate reports, summaries, assignments or statistics", async (t) => {
  const { db, users, request } = await setup(t);
  const report = await createReport(db, sample, users.student);
  const id = report.issue.id;
  assert.equal(
    (await request("/staff/issues", { user: users.otheradmin })).body.total,
    0,
  );
  assert.equal(
    (await request(`/staff/issues/${id}`, { user: users.otheradmin })).status,
    404,
  );
  for (const [suffix, body] of [
    ["status", { status: "acknowledged" }],
    ["updates", { message: "Cross-school edit" }],
    ["tickets", { reason: "Cross-school ticket" }],
  ])
    assert.equal(
      (
        await request(`/staff/issues/${id}/${suffix}`, {
          method: "POST",
          body,
          user: users.otheradmin,
        })
      ).status,
      404,
    );
  assert.equal(
    (
      await request(`/staff/reports/${report.report.id}/triage`, {
        method: "POST",
        body: {},
        user: users.otheradmin,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request(`/reports/${report.report.id}/photos`, {
        user: users.otheradmin,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request(`/staff/issues/${id}`, {
        method: "PATCH",
        body: { assigneeId: users.otheradmin.id },
        user: users.admin,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/reports", {
        method: "POST",
        body: sample,
        user: users.otherstudent,
      })
    ).status,
    400,
  );
  assert.equal(
    (await request("/staff/stats", { user: users.otheradmin })).body
      .reportCount,
    0,
  );
  const draft = await request("/staff/summaries", {
    method: "POST",
    body: { content: "Local school only" },
    user: users.admin,
  });
  assert.equal(draft.status, 201);
  assert.equal(
    (await request("/staff/summaries", { user: users.otheradmin })).body.total,
    0,
  );
  assert.equal(
    (
      await request(`/staff/summaries/${draft.body.id}/publish`, {
        method: "POST",
        user: users.otheradmin,
      })
    ).status,
    404,
  );
  assert.ok(
    (await request("/staff/users", { user: users.admin })).body.items.every(
      (x) => x.id !== users.otheradmin.id,
    ),
  );
  assert.equal(
    (
      await request("/locations?schoolId=uw-tacoma", {
        user: users.otherstudent,
      })
    ).body.items[0].schoolId,
    "demo-university",
  );
});
test("username registration is case-insensitive, validates school and denies arbitrary role or email fields", async (t) => {
  const { request } = await setup(t);
  const body = {
    username: "NewUser",
    schoolId: "demo-university",
    password,
    displayName: "New user",
  };
  const one = await request("/auth/register", { method: "POST", body });
  assert.equal(one.status, 201);
  assert.equal(one.body.user.username, "newuser");
  assert.equal(one.body.user.schoolId, "demo-university");
  assert.equal(one.body.user.role, "student");
  assert.match(one.body.recoveryCode, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(
    (
      await request("/auth/register", {
        method: "POST",
        body: { ...body, username: "NEWUSER" },
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request("/auth/register", {
        method: "POST",
        body: { ...body, username: "unknownschool", schoolId: "unknown" },
      })
    ).status,
    400,
  );
  for (const extra of [{ role: "admin" }, { email: "user@school.edu" }])
    assert.equal(
      (
        await request("/auth/register", {
          method: "POST",
          body: { ...body, ...extra },
        })
      ).status,
      400,
    );
  const login = await request("/auth/login", {
    method: "POST",
    body: { username: "NEWUSER", password },
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.recoveryCode, undefined);
});
test("account recovery is single-use, rotates its code and revokes all old sessions", async (t) => {
  const { request, db } = await setup(t);
  const created = await request("/auth/register", {
    method: "POST",
    body: {
      username: "recoverme",
      schoolId: "uw-tacoma",
      displayName: "Recover",
      password,
    },
  });
  const input = {
    username: "recoverme",
    recoveryCode: created.body.recoveryCode,
    password: "Replacement-password-123!",
  };
  assert.equal(
    (
      await request("/auth/recover", {
        method: "POST",
        body: { ...input, recoveryCode: "x".repeat(43) },
      })
    ).status,
    400,
  );
  const both = await Promise.all([
    request("/auth/recover", { method: "POST", body: input }),
    request("/auth/recover", { method: "POST", body: input }),
  ]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 400]);
  assert.equal((await request("/auth/me", { user: created.body })).status, 401);
  assert.equal(
    (
      await request("/auth/login", {
        method: "POST",
        body: { username: "recoverme", password },
      })
    ).status,
    401,
  );
  const signed = await request("/auth/login", {
    method: "POST",
    body: { username: "recoverme", password: input.password },
  });
  assert.equal(signed.status, 200);
  const stored = await db
    .prepare("SELECT recovery_hash FROM users WHERE username='recoverme'")
    .get();
  assert.notEqual(
    stored.recovery_hash,
    both.find((x) => x.status === 200).body.recoveryCode,
  );
  const [lateLogin, reset] = await Promise.all([
    request("/auth/login", {
      method: "POST",
      body: { username: "recoverme", password: input.password },
    }),
    request("/auth/recover", {
      method: "POST",
      body: {
        username: "recoverme",
        recoveryCode: both.find((x) => x.status === 200).body.recoveryCode,
        password: "Another-private-password-456!",
      },
    }),
  ]);
  assert.equal(reset.status, 200);
  assert.ok([200, 401].includes(lateLogin.status));
  if (lateLogin.status === 200)
    assert.equal(
      (await request("/auth/me", { user: lateLogin.body })).status,
      401,
    );
});

test("cloud preparation refuses to modify a database used by another application", async () => {
  const db = await openDatabase(":memory:");
  try {
    await assertDedicatedDatabase(db);
    await db.exec(
      "CREATE TABLE unrelated_project(id TEXT PRIMARY KEY); INSERT INTO unrelated_project VALUES ('preserved')",
    );
    await assert.rejects(
      () => assertDedicatedDatabase(db),
      /another application/,
    );
    assert.equal(
      (await db.prepare("SELECT id FROM unrelated_project").get()).id,
      "preserved",
    );
  } finally {
    await db.close();
  }
});
test("only school administrators grant staff access; changes revoke sessions and cannot promote admins", async (t) => {
  const { users, request } = await setup(t);
  const body = { username: "student", role: "staff", department: "facilities" };
  assert.equal(
    (
      await request("/admin/roles", {
        method: "POST",
        body,
        user: users.student,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request("/admin/roles", {
        method: "POST",
        body,
        user: users.otheradmin,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request("/admin/roles", {
        method: "POST",
        body: { ...body, role: "admin" },
        user: users.admin,
      })
    ).status,
    400,
  );
  assert.equal(
    (await request("/admin/roles", { method: "POST", body, user: users.admin }))
      .status,
    200,
  );
  assert.equal(
    (await request("/auth/me", { user: users.student })).status,
    401,
  );
  const signed = await request("/auth/login", {
    method: "POST",
    body: { username: "student", password },
  });
  assert.equal(signed.body.user.role, "staff");
  assert.equal(signed.body.user.schoolId, "uw-tacoma");
});
test("rate limits persist across separate application instances", async (t) => {
  const { request, client } = await setup(t);
  const second = await client(2);
  const body = { username: "nobody", password };
  assert.equal(
    (await second("/auth/login", { method: "POST", body })).status,
    401,
  );
  assert.equal(
    (await request("/auth/login", { method: "POST", body })).status,
    401,
  );
  assert.equal(
    (await second("/auth/login", { method: "POST", body })).status,
    429,
  );
});
test("parallel ticket requests are idempotent and failed nested transactions leave no partial writes", async (t) => {
  const { db, users } = await setup(t);
  const report = await createReport(db, sample);
  const tickets = await Promise.all(
    Array.from({ length: 5 }, () =>
      createTicket(
        db,
        report.issue.id,
        { reason: "Inspect heating" },
        users.admin,
      ),
    ),
  );
  assert.equal(new Set(tickets.map((x) => x.ticket.id)).size, 1);
  await transaction(db, async () => {
    await assert.rejects(
      () =>
        transaction(db, async () => {
          await db
            .prepare("UPDATE issues SET title='bad' WHERE id=?")
            .run(report.issue.id);
          throw new Error("rollback");
        }),
      /rollback/,
    );
    assert.notEqual(
      (
        await db
          .prepare("SELECT title FROM issues WHERE id=?")
          .get(report.issue.id)
      ).title,
      "bad",
    );
  });
  const statuses = await Promise.all([
    changeStatus(db, report.issue.id, { status: "acknowledged" }, users.admin),
    changeStatus(db, report.issue.id, { status: "acknowledged" }, users.admin),
  ]);
  assert.ok(statuses.every((x) => x.status === "acknowledged"));
  assert.equal(
    (
      await db
        .prepare(
          "SELECT COUNT(*) AS n FROM status_history WHERE event='status_changed'",
        )
        .get()
    ).n,
    1,
  );
});
test("private Supabase storage uses server-only credentials and fails closed without writing locally", async () => {
  const calls = [];
  const env = {
    VERCEL: "1",
    STORAGE_PROVIDER: "supabase",
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "test-only-key",
  };
  const storage = createStorage(env, "unused", async (url, options) => {
    calls.push({ url, options });
    return new Response(Buffer.from("photo"));
  });
  const key = "12345678-1234-1234-1234-123456789012.webp";
  await storage.put(key, Buffer.from("photo"));
  assert.equal((await storage.read(key)).toString(), "photo");
  await storage.remove(key);
  assert.equal(
    calls[2].url,
    "https://project.supabase.co/storage/v1/object/feedback-photos",
  );
  assert.deepEqual(JSON.parse(calls[2].options.body), { prefixes: [key] });
  assert.deepEqual(
    calls.map((x) => x.options.method),
    ["POST", "GET", "DELETE"],
  );
  assert.ok(
    calls.every(
      (x) =>
        !x.url.includes("public") &&
        x.options.headers.Authorization === "Bearer test-only-key",
    ),
  );
  assert.throws(() => createStorage({ VERCEL: "1" }), /requires private/);
  const failed = createStorage(
    env,
    "unused",
    async () => new Response("private internal details", { status: 403 }),
  );
  await assert.rejects(
    () => failed.read(key),
    (e) => e.code === "STORAGE_UNAVAILABLE" && !e.message.includes("details"),
  );
});
