import { openDatabase, seedLocations } from "./db.js";
import { createUser } from "./auth.js";
import {
  createReport,
  triageReport,
  createTicket,
  changeStatus,
  patchIssue,
} from "./domain.js";
const db = await openDatabase();
try {
  if (!process.env.DEMO_PASSWORD)
    throw new Error(
      "Set a private DEMO_PASSWORD (12+ characters) before seeding demo accounts. Existing account passwords are preserved.",
    );
  await seedLocations(db);
  const users = {};
  for (const [name, role, department] of [
    ["admin", "admin"],
    ["student", "student"],
    ["facilities", "staff", "facilities"],
    ["dining", "staff", "dining"],
  ]) {
    const old = await db
      .prepare("SELECT * FROM users WHERE email=?")
      .get(`${name}@demo.test`);
    users[name] = old
      ? {
          id: old.id,
          role: old.role,
          department: old.department,
          schoolId: old.school_id,
        }
      : await createUser(
          db,
          {
            email: `${name}@demo.test`,
            displayName: `Demo ${name}`,
            password: process.env.DEMO_PASSWORD,
            role,
            department,
          },
          {
            privileged: true,
          },
        );
  }
  const rows = [
    [
      "GWP320",
      "facilities",
      2,
      "Demo: The classroom heater is not working during morning lectures.",
      "urgent",
      "open",
    ],
    [
      "GWP320",
      "facilities",
      2,
      "Demo: Wi-Fi disconnects frequently near the back of the classroom.",
      "normal",
      "acknowledged",
    ],
    [
      "DINING-DEMO",
      "dining",
      3,
      "Demo: Please add more vegetarian lunch options.",
      "normal",
      "open",
    ],
    [
      "EVENT-DEMO",
      "events",
      5,
      "Demo: The campus welcome event was well organized and welcoming.",
      "low",
      "resolved",
    ],
    [
      "GWP320",
      "facilities",
      1,
      "Demo: Water leaking at the classroom entrance makes the floor slippery.",
      "urgent",
      "acknowledged",
    ],
    [
      "DINING-DEMO",
      "dining",
      4,
      "Demo: The lunch staff were helpful with dietary questions.",
      "low",
      "resolved",
    ],
  ];
  for (let index = 0; index < rows.length; index++) {
    const [locationId, category, rating, description, urgency, status] =
      rows[index];
    if (
      await db
        .prepare("SELECT id FROM reports WHERE description=?")
        .get(description)
    )
      continue;
    const result = await createReport(
      db,
      {
        locationId,
        category,
        rating,
        description,
        anonymous: index % 2 === 0,
      },
      users.student,
    );
    await triageReport(
      db,
      result.report.id,
      {
        category,
        subcategory: "demo",
        sentiment: rating > 3 ? "positive" : "negative",
        urgency,
        reason: "Staff-labeled demonstration data; this is not an AI result.",
        needsReview: false,
      },
      users.admin,
    );
    await patchIssue(
      db,
      result.issue.id,
      {
        publicVisible: true,
      },
      users.admin,
    );
    if (category === "facilities")
      await createTicket(
        db,
        result.issue.id,
        {
          reason: "Demonstration maintenance request.",
        },
        users.admin,
      );
    if (status !== "open")
      await changeStatus(
        db,
        result.issue.id,
        {
          status: "acknowledged",
          message: "Demo: Staff are looking into this issue.",
        },
        users.admin,
      );
    if (status === "resolved")
      await changeStatus(
        db,
        result.issue.id,
        {
          status: "resolved",
          message: "Demo: This feedback has been addressed.",
        },
        users.admin,
      );
    const createdAt = new Date(Date.now() - index * 86400000).toISOString();
    await db
      .prepare("UPDATE reports SET created_at=? WHERE id=?")
      .run(createdAt, result.report.id);
    await db
      .prepare("UPDATE issues SET created_at=? WHERE id=?")
      .run(createdAt, result.issue.id);
  }
  console.log(
    "Demo records prepared. Usernames: admin, student, facilities, dining. Passwords were not printed.",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.close();
}
