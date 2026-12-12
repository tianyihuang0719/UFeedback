import test from "node:test";
import assert from "node:assert/strict";
import { openDatabase, seedLocations } from "../src/db.js";
import { SAMPLE_REPORTS, seedSampleReports } from "../src/sample-data.js";

async function seededDatabase(t) {
  const db = await openDatabase(":memory:");
  t.after(() => db.close());
  await seedLocations(db);
  return db;
}

async function count(db, sql) {
  return Number((await db.prepare(sql).get()).n);
}

test("every sample report points at an active campus location", async (t) => {
  const db = await seededDatabase(t);
  for (const [locationId] of SAMPLE_REPORTS) {
    const row = await db.prepare("SELECT id FROM locations WHERE id = ? AND active = 1").get(locationId);
    assert.ok(row, `missing location ${locationId}`);
  }
});

test("seeding loads every sample report, its issue, and a ticket for each urgent facilities report", async (t) => {
  const db = await seededDatabase(t);
  assert.equal(await seedSampleReports(db), SAMPLE_REPORTS.length);
  assert.equal(await count(db, "SELECT COUNT(*) AS n FROM reports"), SAMPLE_REPORTS.length);
  assert.equal(await count(db, "SELECT COUNT(*) AS n FROM issues WHERE public_visible = 1"), SAMPLE_REPORTS.length);
  const urgentFacilities = SAMPLE_REPORTS.filter(([, category, , , urgency]) => category === "facilities" && urgency === "urgent");
  assert.equal(await count(db, "SELECT COUNT(*) AS n FROM tickets"), urgentFacilities.length);
  for (const status of ["open", "acknowledged", "resolved"]) {
    const expected = SAMPLE_REPORTS.filter((row) => row[5] === status).length;
    assert.equal(await count(db, `SELECT COUNT(*) AS n FROM issues WHERE status = '${status}'`), expected, status);
  }
  const schools = await db.prepare("SELECT DISTINCT l.school_id AS id FROM reports r JOIN locations l ON l.id = r.location_id ORDER BY 1").all();
  assert.deepEqual(schools.map((row) => row.id), ["uw-bothell", "uw-seattle", "uw-tacoma"]);
});

test("seeding twice adds nothing the second time", async (t) => {
  const db = await seededDatabase(t);
  await seedSampleReports(db);
  assert.equal(await seedSampleReports(db), 0);
  assert.equal(await count(db, "SELECT COUNT(*) AS n FROM reports"), SAMPLE_REPORTS.length);
});

test("seeding refuses a sample report whose location does not exist", async (t) => {
  const db = await seededDatabase(t);
  const unknown = [["UWS-MGH", "facilities", 2, "Report at a building code that is not in the catalog.", "normal", "open"]];
  await assert.rejects(seedSampleReports(db, unknown), /'UWS-MGH' is not an active campus location/);
  assert.equal(await count(db, "SELECT COUNT(*) AS n FROM reports"), 0);
});
