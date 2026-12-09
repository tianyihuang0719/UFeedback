import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openDatabase, migrateDatabase, seedLocations } from "../src/db.js";
import { createUser, createSession } from "../src/auth.js";
import { createReport, trackReport, listLocations } from "../src/domain.js";
import { createApp } from "../src/app.js";

const sample = { category: "facilities", rating: 2, description: "Acceptance test: broken classroom heating", anonymous: true };
async function client(t, db) {
  const server = await new Promise((resolve) => {
    const server = createApp({ db, env: {}, logger: { error() {} } }).listen(0, "127.0.0.1", () => resolve(server));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return async (path, { token, body } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method: body ? "POST" : "GET",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: response.headers.get("content-type")?.includes("json") ? await response.json() : await response.text() };
  };
}

test("campus catalog exposes only three schools and distinct building catalogs; every campus supports feedback and QR codes", async (t) => {
  const db = await openDatabase(":memory:");
  t.after(() => db.close());
  const request = await client(t, db);
  assert.deepEqual((await request("/schools")).body.items.map((s) => s.id).sort(), ["uw-bothell", "uw-seattle", "uw-tacoma"]);
  for (const [school, count, location] of [["uw-tacoma", 23, "UWT-GWP"], ["uw-bothell", 27, "UWB-UW1"], ["uw-seattle", 224, "UWS-973189"]]) {
    const items = (await request(`/locations?schoolId=${school}`)).body.items;
    assert.equal(items.length, count);
    assert.ok(items.every((x) => x.schoolId === school && !/demo/i.test(x.name)));
    assert.equal(new Set(items.map((x) => x.name)).size, count);
    assert.equal((await request(`/locations/${location}`)).body.schoolId, school);
    const qr = await request(`/locations/${location}/qr`);
    assert.equal(qr.status, 200);
    assert.match(qr.body, /<svg/);
    const user = await createUser(db, { username: `student_${school}`, schoolId: school, displayName: school, password: "Private-test-password-123!" });
    const { token } = await createSession(db, user.id);
    const submitted = await request("/reports", { token, body: { ...sample, locationId: location } });
    assert.equal(submitted.status, 201);
    assert.equal((await request(`/locations?schoolId=wrong-school`, { token })).body.items[0].schoolId, school);
    const otherLocation = school === "uw-tacoma" ? "UWB-UW1" : "UWT-GWP";
    assert.equal((await request("/reports", { token, body: { ...sample, locationId: otherLocation } })).status, 400);
  }
  assert.equal(await seedLocations(db), 274);
  assert.equal(await seedLocations(db), 274);
});

test("version 5 retires room/demo choices while preserving old accounts, reports, sessions and tracking", async (t) => {
  const db = await openDatabase(":memory:", { migrate: false });
  t.after(() => db.close());
  await db.exec("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)");
  for (const [version, file] of [[1, "schema.sql"], [2, "migrations/002-local-features.sql"], [3, "migrations/003-schools.sql"], [4, "migrations/004-project-identity.sql"]]) {
    await db.exec(await readFile(new URL(`../src/${file}`, import.meta.url), "utf8"));
    await db.prepare("INSERT INTO schema_migrations VALUES (?,?)").run(version, new Date().toISOString());
  }
  // Seed with the current report shape while the campus-catalog migration remains pending.
  await db.exec(await readFile(new URL("../src/migrations/006-report-archive.sql", import.meta.url), "utf8"));
  await db.prepare("INSERT INTO schema_migrations VALUES (?,?)").run(6, new Date().toISOString());
  await db.exec("INSERT INTO locations(id,name,building,school_id) VALUES ('GWP320','GWP 320','GWP','uw-tacoma'),('DINING-DEMO','Demo dining hall','Demo campus','uw-tacoma'),('DEMO-LIBRARY','Demo library','Demo campus','demo-university')");
  const user = await createUser(db, { username: "legacy_demo", schoolId: "demo-university", displayName: "Legacy user", password: "Private-test-password-123!" });
  await createSession(db, user.id);
  const records = [await createReport(db, { ...sample, locationId: "GWP320" }), await createReport(db, { ...sample, locationId: "DEMO-LIBRARY" }, user)];
  const before = {};
  for (const table of ["users", "reports", "issues", "sessions", "status_history"])
    before[table] = await db.prepare(`SELECT * FROM ${table} ORDER BY 1`).all();
  await migrateDatabase(db);
  await seedLocations(db);
  for (const [table, rows] of Object.entries(before)) assert.deepEqual(await db.prepare(`SELECT * FROM ${table} ORDER BY 1`).all(), rows);
  for (const record of records) assert.equal((await trackReport(db, record.report.id, null, record.trackingToken)).report.id, record.report.id);
  assert.equal((await db.prepare("SELECT active FROM schools WHERE id='demo-university'").get()).active, 0);
  assert.deepEqual(await listLocations(db, "demo-university"), []);
  const request = await client(t, db);
  for (const id of ["GWP320", "DINING-DEMO", "DEMO-LIBRARY"]) {
    assert.equal((await request(`/locations/${id}`)).status, 404);
    assert.equal((await request(`/locations/${id}/qr`)).status, 404);
    assert.equal((await request("/reports", { body: { ...sample, locationId: id } })).status, 400);
  }
  assert.equal((await request("/auth/register", { body: { username: "retired_school", schoolId: "demo-university", displayName: "Test", password: "Private-test-password-123!" } })).status, 400);
});
