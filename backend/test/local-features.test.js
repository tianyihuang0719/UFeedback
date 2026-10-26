import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readdirSync,
  rmSync,
  readFileSync,
  existsSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import sharp from "sharp";
import { createApp } from "../src/app.js";
import { openDatabase, seedLocations } from "../src/db.js";
import { createUser, createSession } from "../src/auth.js";
import {
  createReport,
  patchIssue,
  createTicket,
  addUpdate,
  triageReport,
} from "../src/domain.js";
import { mergeIssues, createPhotoStore } from "../src/resources.js";
import { createMailer } from "./legacy/mail.js";
import {
  createSnapshot,
  verifySnapshot,
  restoreSnapshot,
} from "../src/backup.js";
import { createStorage } from "../src/storage.js";
import { createOIDC } from "./legacy/oidc.js";
import { importSQLite } from "../src/legacy-import.js";
import { startScheduler } from "./legacy/scheduler.js";
function temporary(t) {
  const folder = mkdtempSync(join(tmpdir(), "ufeedback-features-"));
  t.after(() => {
    assert.ok(resolve(folder).startsWith(resolve(tmpdir()) + sep));
    rmSync(folder, {
      recursive: true,
      force: true,
    });
  });
  return folder;
}
const sample = {
  locationId: "UWT-GWP",
  category: "facilities",
  rating: 2,
  description: "The classroom heater is not working.",
  anonymous: true,
};
async function setup(t, options = {}) {
  const directory = temporary(t),
    db = await openDatabase(":memory:");
  await seedLocations(db);
  const admin = await createUser(
    db,
    {
      email: "admin@test.example",
      displayName: "Admin",
      password: "A-private-test-password",
      role: "admin",
    },
    {
      privileged: true,
    },
  );
  const student = await createUser(db, {
    username: "student",
    schoolId: "uw-tacoma",
    displayName: "Student",
    password: "A-private-test-password",
  });
  // Imported legacy users retain optional email for compatibility checks only.
  await db
    .prepare("UPDATE users SET email=? WHERE id=?")
    .run("student@test.example", student.id);
  student.email = "student@test.example";
  admin.email = "admin@test.example";
  const tokens = {
    admin: (await createSession(db, admin.id)).token,
    student: (await createSession(db, student.id)).token,
  };
  const app = createApp({
    db,
    env: {},
    photoDirectory: join(directory, "uploads"),
    logger: {
      error() {},
    },
    ...options,
  });
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(
    path,
    { method = "GET", body, actor, tracking, form } = {},
  ) {
    const headers = {};
    if (actor) headers.Authorization = `Bearer ${tokens[actor]}`;
    if (tracking) headers["X-Tracking-Token"] = tracking;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, {
      method,
      headers,
      body: form || (body === undefined ? undefined : JSON.stringify(body)),
    });
    const type = response.headers.get("content-type") || "";
    return {
      status: response.status,
      body: type.includes("application/json")
        ? await response.json()
        : Buffer.from(await response.arrayBuffer()),
      type,
    };
  }
  return {
    db,
    directory,
    admin,
    student,
    request,
    app,
  };
}
const formFor = (buffer, type = "image/png") => {
  const form = new FormData();
  form.append(
    "photo",
    new Blob([buffer], {
      type,
    }),
    "untrusted-name",
  );
  return form;
};
test("real photo upload re-encodes content, protects reads and enforces the attachment cap", async (t) => {
  const { request, directory } = await setup(t);
  const submitted = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  const path = `/api/reports/${submitted.report.id}/photos`,
    tracking = submitted.trackingToken;
  const png = await sharp({
    create: {
      width: 16,
      height: 12,
      channels: 3,
      background: "#669966",
    },
  })
    .png()
    .toBuffer();
  assert.equal(
    (
      await request(path, {
        method: "POST",
        form: formFor(png),
      })
    ).status,
    404,
  );
  const uploaded = await request(path, {
    method: "POST",
    tracking,
    form: formFor(png),
  });
  assert.equal(uploaded.status, 201);
  const photo = uploaded.body.id;
  assert.equal((await request(`/api/photos/${photo}`)).status, 404);
  const read = await request(`/api/photos/${photo}`, {
    tracking,
  });
  assert.equal(read.type, "image/webp");
  assert.equal((await sharp(read.body).metadata()).format, "webp");
  assert.equal(
    (
      await request(`/api/photos/${photo}`, {
        actor: "admin",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(`/api/photos/${photo}`, {
        actor: "student",
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request(path, {
        tracking,
      })
    ).body.items.length,
    1,
  );
  await request(path, {
    method: "POST",
    tracking,
    form: formFor(png),
  });
  await request(path, {
    method: "POST",
    tracking,
    form: formFor(png),
  });
  assert.equal(
    (
      await request(path, {
        method: "POST",
        tracking,
        form: formFor(png),
      })
    ).status,
    409,
  );
  assert.equal(readdirSync(join(directory, "uploads")).length, 3);
});
test("invalid raster content, extra multipart fields and oversized uploads fail without storing a photo", async (t) => {
  const { request, db } = await setup(t);
  const value = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  const path = `/api/reports/${value.report.id}/photos`,
    tracking = value.trackingToken;
  assert.equal(
    (
      await request(path, {
        method: "POST",
        tracking,
        form: formFor("<svg><script>bad()</script></svg>", "image/png"),
      })
    ).status,
    400,
  );
  const form = formFor("invalid");
  form.append("unexpected", "x");
  assert.equal(
    (
      await request(path, {
        method: "POST",
        tracking,
        form,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(path, {
        method: "POST",
        tracking,
        form: formFor(Buffer.alloc(5 * 1024 * 1024 + 1)),
      })
    ).status,
    413,
  );
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM photos").get()).n,
    0,
  );
});
test("only staff-curated public issues appear in suggestions; joining preserves private report access", async (t) => {
  const { request, db, admin } = await setup(t);
  const initial = (
    await request("/api/reports", {
      method: "POST",
      body: sample,
    })
  ).body;
  assert.equal(
    (await request("/api/similar?locationId=UWT-GWP&text=heater")).body.items
      .length,
    0,
  );
  await patchIssue(
    db,
    initial.issue.id,
    {
      title: "Classroom heater failure",
      publicVisible: true,
    },
    admin,
  );
  const matches = (await request("/api/similar?locationId=UWT-GWP&text=heater"))
    .body.items;
  assert.equal(matches.length, 1);
  assert.equal(Object.hasOwn(matches[0], "description"), false);
  const second = (
    await request("/api/reports", {
      method: "POST",
      body: {
        ...sample,
        description: "The room is still very cold today.",
        issueId: initial.issue.id,
      },
    })
  ).body;
  assert.equal(second.issue.id, initial.issue.id);
  assert.equal(second.issue.reportCount, 2);
  const tracked = await request(`/api/reports/${second.report.id}`, {
    tracking: second.trackingToken,
  });
  assert.equal(
    JSON.stringify(tracked.body).includes(initial.report.description),
    false,
  );
  assert.equal(
    (
      await request("/api/reports", {
        method: "POST",
        body: {
          ...sample,
          locationId: "UWT-UWY",
          issueId: initial.issue.id,
        },
      })
    ).status,
    409,
  );
});
test("merge retains feedback and updates while cancelling duplicate effective tickets", async (t) => {
  const { db, admin, request } = await setup(t);
  const source = await createReport(db, sample),
    target = await createReport(db, {
      ...sample,
      description: "Another report about the same heater.",
    });
  await createTicket(
    db,
    source.issue.id,
    {
      reason: "First maintenance request",
    },
    admin,
  );
  await createTicket(
    db,
    target.issue.id,
    {
      reason: "Second maintenance request",
    },
    admin,
  );
  await addUpdate(
    db,
    source.issue.id,
    {
      message: "Technician assigned.",
    },
    admin,
  );
  await mergeIssues(
    db,
    source.issue.id,
    {
      targetIssueId: target.issue.id,
    },
    admin,
  );
  const tickets = await db
    .prepare("SELECT status FROM tickets WHERE issue_id=?")
    .all(target.issue.id);
  assert.equal(tickets.filter((row) => row.status !== "cancelled").length, 1);
  assert.equal(tickets.length, 2);
  assert.equal(
    (
      await db
        .prepare("SELECT COUNT(*) AS n FROM reports WHERE issue_id=?")
        .get(target.issue.id)
    ).n,
    2,
  );
  const tracked = await request(`/api/reports/${source.report.id}`, {
    tracking: source.trackingToken,
  });
  assert.equal(tracked.body.issue.id, target.issue.id);
  assert.equal(tracked.body.updates[0].message, "Technician assigned.");
  assert.equal(
    (
      await request("/api/staff/issues", {
        actor: "admin",
      })
    ).body.total,
    1,
  );
});
test("notification opt-in creates private outbox entries; offline processing makes previews, not delivery claims", async (t) => {
  const directory = temporary(t);
  const { db, admin, student } = await setup(t);
  const first = await createReport(
    db,
    {
      ...sample,
      emailUpdates: true,
    },
    student,
  );
  await createReport(db, sample, student);
  await addUpdate(
    db,
    first.issue.id,
    {
      message: "A technician is scheduled.",
    },
    admin,
  );
  let sent = 0;
  const mailer = createMailer(db, {
    env: {
      MAIL_PREVIEW_DIR: directory,
    },
    transport: {
      async sendMail() {
        sent++;
        return {
          message: Buffer.from("To: student@test.example\r\n\r\nPreview only"),
        };
      },
    },
  });
  assert.equal(mailer.mode, "local_preview");
  const result = await mailer.flush(admin);
  assert.equal(result.preview, 1);
  assert.equal(result.sent, 0);
  assert.equal(sent, 1);
  assert.equal(readdirSync(directory).length, 1);
  assert.equal((await mailer.list(admin))[0].status, "preview");
  assert.equal(
    JSON.stringify(await mailer.list(admin)).includes(student.email),
    false,
  );
  assert.equal((await mailer.flush(admin)).preview, 0);
});
test("SMTP mode blocks recipients outside the explicit allowlist without contacting the transport", async (t) => {
  const { db, admin, student } = await setup(t);
  const report = await createReport(
    db,
    {
      ...sample,
      emailUpdates: true,
    },
    student,
  );
  await addUpdate(
    db,
    report.issue.id,
    {
      message: "Working on this.",
    },
    admin,
  );
  let calls = 0;
  const mailer = createMailer(db, {
    env: {
      SMTP_HOST: "example.invalid",
      SMTP_USER: "test",
      SMTP_PASSWORD: "not-a-real-secret",
      SMTP_FROM: "test@example.invalid",
      SMTP_RECIPIENT_ALLOWLIST: "someone-else@example.test",
    },
    transport: {
      async sendMail() {
        calls++;
      },
    },
  });
  const result = await mailer.flush(admin);
  assert.equal(result.blocked, 1);
  assert.equal(calls, 0);
});
test("QR and external-service status are available without fake external success", async (t) => {
  const { request } = await setup(t);
  assert.equal(
    (await request("/api/locations/UWT-GWP/qr")).type,
    "image/svg+xml; charset=utf-8",
  );
  assert.equal((await request("/api/locations/unknown/qr")).status, 404);
  const meta = (await request("/api/meta")).body;
  assert.equal(meta.features.photos, true);
  assert.equal(meta.features.aiTriage, false);
  assert.equal(meta.features.oidc, false);
  assert.equal(meta.features.emailMode, "off");
  assert.equal((await request("/api/auth/oidc/start")).status, 404);
});
test("backup is a consistent readable snapshot with protected photos and preserves version-one data on migration", async (t) => {
  const directory = temporary(t),
    file = join(directory, "legacy.sqlite");
  const legacy = new DatabaseSync(file);
  legacy.exec(
    readFileSync(new URL("../src/schema.sql", import.meta.url), "utf8"),
  );
  await legacy
    .prepare("INSERT INTO schema_migrations(version,applied_at) VALUES (1,?)")
    .run(new Date().toISOString());
  await legacy
    .prepare(
      "INSERT INTO locations(id,name,building) VALUES ('OLD','Original room','Old building')",
    )
    .run();
  legacy.close();
  const db = await openDatabase(join(directory, "postgres"));
  await importSQLite(db, file);
  try {
    assert.equal(
      (await db.prepare("SELECT name FROM locations WHERE id='OLD'").get())
        .name,
      "Original room",
    );
    assert.equal(
      (await db.prepare("SELECT COUNT(*) AS n FROM schema_migrations").get()).n,
      5,
    );
    const report = await createReport(db, {
      ...sample,
      locationId: "OLD",
    });
    const photos = createPhotoStore(db, join(directory, "uploads"));
    const png = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 3,
        background: "#777777",
      },
    })
      .png()
      .toBuffer();
    await photos.add(
      report.report.id,
      {
        buffer: png,
      },
      null,
      report.trackingToken,
    );
    const snapshot = join(directory, "snapshot");
    await createSnapshot(db, snapshot, join(directory, "uploads"));
    assert.equal((await verifySnapshot(snapshot)).integrity, "ok");
    assert.equal((await verifySnapshot(snapshot)).photos, 1);
    assert.ok(existsSync(join(snapshot, "manifest.json")));
    await assert.rejects(
      () => createSnapshot(db, snapshot),
      /never overwritten/,
    );
    const restored = await openDatabase(
      join(directory, "restore", "nested", "postgres"),
    );
    try {
      await restoreSnapshot(
        restored,
        snapshot,
        createStorage({}, join(directory, "restored-photos")),
      );
      assert.equal(
        (await restored.prepare("SELECT COUNT(*) AS n FROM reports").get()).n,
        1,
      );
      const photoStore = createPhotoStore(
        restored,
        join(directory, "restored-photos"),
      );
      const list = await photoStore.list(
        report.report.id,
        null,
        report.trackingToken,
      );
      assert.equal(list.length, 1);
      assert.ok(
        (await photoStore.read(list[0].id, null, report.trackingToken)).length >
          0,
      );
      await assert.rejects(() => importSQLite(restored, file), /empty target/);
    } finally {
      await restored.close();
    }
    writeFileSync(join(snapshot, "data.json"), "{}");
    await assert.rejects(() => verifySnapshot(snapshot), /checksum/);
  } finally {
    await db.close();
  }
});
test("OIDC validates browser binding, state, nonce and one-time exchange; new identities never become staff", async (t) => {
  const { db } = await setup(t);
  let validation,
    signatureChecks = false;
  const fake = {
    async discovery() {
      return {};
    },
    enableNonRepudiationChecks() {
      signatureChecks = true;
    },
    randomState: () => "state-value",
    randomNonce: () => "nonce-value",
    randomPKCECodeVerifier: () => "verifier-value",
    async calculatePKCECodeChallenge() {
      return "challenge";
    },
    buildAuthorizationUrl: () => new URL("https://id.example/authorize"),
    async authorizationCodeGrant(_cfg, _url, checks) {
      validation = checks;
      return {
        claims: () => ({
          iss: "https://id.example",
          sub: "new-subject",
          email: "new-user@test.example",
          email_verified: true,
          name: "New SSO user",
        }),
      };
    },
  };
  const identity = createOIDC(db, {
    env: {
      OIDC_ISSUER: "https://id.example",
      OIDC_CLIENT_ID: "test-client",
      OIDC_CLIENT_SECRET: "test-secret",
      OIDC_CALLBACK_URL: "http://127.0.0.1:3001/api/auth/oidc/callback",
      PUBLIC_APP_URL: "http://127.0.0.1:5173",
    },
    client: fake,
  });
  const started = await identity.start();
  assert.ok(signatureChecks);
  await assert.rejects(
    async () =>
      await identity.callback(
        {
          state: "state-value",
          code: "code",
        },
        "wrong-cookie",
      ),
    (error) => error.code === "OIDC_STATE",
  );
  const result = await identity.callback(
    {
      state: "state-value",
      code: "code",
    },
    started.cookie.split(";")[0],
  );
  assert.equal(validation.expectedNonce, "nonce-value");
  assert.equal(validation.pkceCodeVerifier, "verifier-value");
  assert.equal(validation.idTokenExpected, true);
  const code = new URLSearchParams(new URL(result.url).hash.split("?")[1]).get(
    "code",
  );
  const session = await identity.exchange(code, 24);
  assert.equal(session.user.role, "student");
  await assert.rejects(
    async () => await identity.exchange(code, 24),
    (error) => error.code === "OIDC_EXCHANGE",
  );
  await assert.rejects(
    async () =>
      await identity.callback(
        {
          state: "state-value",
          code: "code",
        },
        started.cookie,
      ),
    (error) => error.code === "OIDC_STATE",
  );
});
test("disabled scheduler never calls a model, and no-data weekly runs are not repeated", async (t) => {
  const { db, admin } = await setup(t);
  let summaries = 0,
    drains = 0;
  const ai = {
    enabled: false,
    async drain() {
      drains++;
    },
    async summary() {
      summaries++;
    },
  };
  const scheduler = startScheduler(db, {
    ai,
    mailer: {
      async flush() {},
    },
    env: {},
  });
  await scheduler.tick();
  scheduler.stop();
  assert.equal(summaries, 0);
  assert.equal(drains, 1);
  ai.enabled = true;
  ai.summary = async () => {
    summaries++;
    throw Object.assign(new Error("none"), {
      code: "NO_DATA",
    });
  };
  const enabled = startScheduler(db, {
    ai,
    mailer: {
      async flush() {},
    },
    env: {
      WEEKLY_SUMMARY_ENABLED: "1",
      SCHEDULER_USER_EMAIL: admin.email,
    },
  });
  await enabled.tick();
  await enabled.tick();
  enabled.stop();
  assert.equal(summaries, 4);
});
test("tenant UPN mapping is explicit, tenant-bound and cannot automatically link a local account", async (t) => {
  const { db, student } = await setup(t);
  const tenant = "test-tenant";
  let claims = {
    iss: `https://login.microsoftonline.com/${tenant}/v2.0`,
    sub: "school-user",
    tid: tenant,
    preferred_username: "student@school.example",
    name: "School student",
  };
  const client = {
    async discovery() {
      return {};
    },
    enableNonRepudiationChecks() {},
    randomState: () => "another-state",
    randomNonce: () => "nonce",
    randomPKCECodeVerifier: () => "verifier",
    async calculatePKCECodeChallenge() {
      return "challenge";
    },
    buildAuthorizationUrl: () =>
      new URL("https://login.microsoftonline.com/authorize"),
    async authorizationCodeGrant() {
      return {
        claims: () => claims,
      };
    },
  };
  const env = {
    OIDC_ISSUER: claims.iss,
    OIDC_CLIENT_ID: "offline-client",
    OIDC_CLIENT_SECRET: "offline-test-secret",
    OIDC_CALLBACK_URL: "http://127.0.0.1:3001/api/auth/oidc/callback",
    PUBLIC_APP_URL: "http://127.0.0.1:5173",
    OIDC_TENANT_ID: tenant,
    OIDC_ALLOWED_DOMAINS: "school.example",
  };
  let service = createOIDC(db, {
    env,
    client,
  });
  let started = await service.start();
  await assert.rejects(
    async () =>
      await service.callback(
        {
          state: "another-state",
          code: "test",
        },
        started.cookie,
      ),
    (error) => error.code === "OIDC_EMAIL_UNVERIFIED",
  );
  service = createOIDC(db, {
    env: {
      ...env,
      OIDC_TRUST_TENANT_UPN: "1",
    },
    client,
  });
  started = await service.start();
  const callback = await service.callback(
    {
      state: "another-state",
      code: "test",
    },
    started.cookie,
  );
  const code = new URLSearchParams(
    new URL(callback.url).hash.split("?")[1],
  ).get("code");
  assert.equal((await service.exchange(code, 24)).user.role, "student");
  claims = {
    ...claims,
    sub: "different-subject",
    email: student.email,
    email_verified: true,
  };
  service = createOIDC(db, {
    env: {
      ...env,
      OIDC_ALLOWED_DOMAINS: "test.example",
    },
    client,
  });
  started = await service.start();
  await assert.rejects(
    async () =>
      await service.callback(
        {
          state: "another-state",
          code: "test",
        },
        started.cookie,
      ),
    (error) => error.code === "OIDC_ACCOUNT_EXISTS",
  );
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM external_identities").get()).n,
    1,
  );
});
test("combined deployment serves frontend assets while protecting dotfiles and retaining API routing", async (t) => {
  const folder = temporary(t);
  writeFileSync(
    join(folder, "index.html"),
    "<!doctype html><title>UFeedback</title>",
  );
  writeFileSync(join(folder, ".env"), "PRIVATE_TEST_VALUE=not-a-real-secret");
  const { request } = await setup(t, {
    env: {
      STATIC_DIR: folder,
    },
  });
  assert.equal((await request("/")).status, 200);
  assert.match((await request("/")).body.toString(), /UFeedback/);
  assert.equal((await request("/.env")).status, 404);
  assert.equal((await request("/api/locations")).body.items.length, 23);
});
