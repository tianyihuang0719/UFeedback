import assert from "node:assert/strict";
import { openDatabase, seedLocations } from "../src/db.js";
import { createUser, createSession } from "../src/auth.js";
import {
  createReport,
  createTicket,
  listIssues,
  changeStatus,
} from "../src/domain.js";
import { getFeedbackStats } from "../src/stats.js";
if (!process.env.TEST_DATABASE_URL)
  throw new Error(
    "Use a dedicated empty PostgreSQL test database through TEST_DATABASE_URL.",
  );
const db = await openDatabase(undefined, {
  url: process.env.TEST_DATABASE_URL,
  migrate: true,
});
try {
  assert.equal(
    (await db.prepare("SELECT COUNT(*) AS n FROM users").get()).n,
    0,
    "Use an empty disposable database",
  );
  await seedLocations(db);
  const admin = await createUser(
    db,
    {
      username: "nativeadmin",
      schoolId: "uw-tacoma",
      displayName: "Admin",
      password: "Test-only-password-123!",
      role: "admin",
    },
    { privileged: true },
  );
  assert.ok((await createSession(db, admin.id)).token);
  const report = await createReport(db, {
    locationId: "GWP320",
    category: "facilities",
    rating: 2,
    description: "PostgreSQL native concurrency check",
    anonymous: true,
  });
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      createTicket(db, report.issue.id, { reason: "Inspect" }, admin),
    ),
  );
  assert.equal(new Set(results.map((x) => x.ticket.id)).size, 1);
  await changeStatus(
    db,
    report.issue.id,
    { status: "acknowledged", message: "Assigned" },
    admin,
  );
  assert.equal((await listIssues(db, admin, {}, 25, 0)).total, 1);
  assert.equal((await getFeedbackStats(db, admin, {})).averageRating, 2);
  const secured = await db
    .prepare("SELECT relrowsecurity FROM pg_class WHERE relname='users'")
    .get();
  assert.equal(secured.relrowsecurity, true);
  console.log(
    "Native PostgreSQL migrations, transactions, pooling, permissions and statistics passed.",
  );
} finally {
  await db.close();
}
