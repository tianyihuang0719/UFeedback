import { randomUUID, timingSafeEqual } from "node:crypto";
import { hashToken, newToken } from "./auth.js";
import { transaction } from "./db.js";
import {
  boolean,
  CATEGORIES,
  choice,
  departmentFor,
  fail,
  fields,
  integer,
  STATUSES,
  text,
  URGENCIES,
} from "./errors.js";
const now = () => new Date().toISOString();
const issueQuery = `SELECT i.*, l.name AS location_name, l.building, l.school_id,
  (SELECT COUNT(*) FROM reports r WHERE r.issue_id = i.id AND r.archived_at IS NULL) AS report_count,
  (SELECT AVG(r.rating)::double precision FROM reports r WHERE r.issue_id = i.id AND r.archived_at IS NULL) AS average_rating
  FROM issues i JOIN locations l ON l.id = i.location_id`;
function presentIssue(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    department: row.department,
    urgency: row.urgency,
    status: row.status,
    reviewStatus: row.review_status,
    triageReason: row.triage_reason,
    assigneeId: row.assignee_id,
    publicVisible: Boolean(row.public_visible),
    mergedInto: row.merged_into,
    manualOverride: Boolean(row.manual_override),
    location: {
      id: row.location_id,
      name: row.location_name,
      building: row.building,
    },
    reportCount: row.report_count,
    averageRating: row.average_rating,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
async function findIssue(db, id) {
  const issue = await db.prepare(`${issueQuery} WHERE i.id = ?`).get(id);
  if (!issue) fail(404, "NOT_FOUND", "Issue not found.");
  return issue;
}
export async function authorizeIssue(db, id, actor) {
  if (!actor || !["staff", "admin"].includes(actor.role))
    fail(403, "FORBIDDEN", "Staff access is required.");
  const issue = await findIssue(db, id);
  if (actor.schoolId !== issue.school_id)
    fail(404, "NOT_FOUND", "Issue not found.");
  if (actor.role === "staff" && actor.department !== issue.department) {
    fail(403, "FORBIDDEN", "This issue belongs to another department.");
  }
  return issue;
}
async function addHistory(
  db,
  issueId,
  event,
  actorId,
  { from = null, to = null, note = "", ticketId = null } = {},
) {
  await db
    .prepare(
      `INSERT INTO status_history
    (id, issue_id, ticket_id, actor_id, event, from_status, to_status, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      randomUUID(),
      issueId,
      ticketId,
      actorId,
      event,
      from,
      to,
      note,
      now(),
    );
}
function presentReport(row) {
  return {
    id: row.id,
    issueId: row.issue_id,
    locationId: row.location_id,
    category: row.category,
    rating: row.rating,
    description: row.description,
    anonymous: Boolean(row.anonymous),
    emailUpdates: Boolean(row.email_updates),
    triageStatus: row.triage_status,
    triage: row.triage_json ? JSON.parse(row.triage_json) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    archivedAt: row.archived_at || null,
  };
}
function presentTicket(row) {
  return {
    id: row.id,
    issueId: row.issue_id,
    status: row.status,
    urgency: row.urgency,
    source: row.source,
    reason: row.reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
export async function listLocations(db, schoolId) {
  return await db
    .prepare(
      `SELECT id,name,building,school_id AS "schoolId" FROM locations WHERE active=1 AND school_id=? ORDER BY name`,
    )
    .all(schoolId);
}
async function createReportImpl(db, input, actor = null) {
  fields(
    input,
    [
      "locationId",
      "category",
      "rating",
      "description",
      "anonymous",
      "emailUpdates",
      "issueId",
    ],
    ["locationId", "category", "rating", "description"],
  );
  const locationId = text(input.locationId, "locationId", {
    max: 80,
  });
  const location = await db
    .prepare("SELECT id,school_id FROM locations WHERE id=? AND active=1")
    .get(locationId);
  if (!location || (actor && actor.schoolId !== location.school_id)) {
    fail(400, "INVALID_LOCATION", "Choose an active campus location.");
  }
  const category = choice(input.category, "category", CATEGORIES);
  const rating = integer(input.rating, "rating", 1, 5);
  const description = text(input.description, "description", {
    min: 5,
    max: 4000,
  });
  const anonymous =
    input.anonymous === undefined
      ? !actor
      : boolean(input.anonymous, "anonymous");
  if (!actor && !anonymous)
    fail(401, "UNAUTHENTICATED", "Sign in to submit a named report.");
  const emailUpdates =
    input.emailUpdates === undefined
      ? false
      : boolean(input.emailUpdates, "emailUpdates");
  if (emailUpdates && !actor)
    fail(401, "UNAUTHENTICATED", "Sign in to subscribe to email updates.");
  let existing = null;
  if (input.issueId !== undefined) {
    existing = await findIssue(
      db,
      text(input.issueId, "issueId", {
        max: 80,
      }),
    );
    if (
      !existing.public_visible ||
      existing.merged_into ||
      existing.status === "resolved" ||
      existing.location_id !== locationId ||
      existing.category !== category
    )
      fail(
        409,
        "ISSUE_UNAVAILABLE",
        "This issue is not open for additional reports.",
      );
  }
  const issueId = existing?.id || randomUUID();
  const reportId = randomUUID();
  const trackingToken = newToken();
  const createdAt = now();
  await transaction(db, async () => {
    if (!existing)
      await db
        .prepare(
          `INSERT INTO issues
      (id, location_id, title, category, department, triage_reason, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          issueId,
          locationId,
          description.slice(0, 100),
          category,
          departmentFor(category),
          "Awaiting staff review.",
          createdAt,
          createdAt,
        );
    await db
      .prepare(
        `INSERT INTO reports
      (id, issue_id, user_id, location_id, category, rating, description, anonymous, tracking_hash, created_at, email_updates)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        reportId,
        issueId,
        actor?.id || null,
        locationId,
        category,
        rating,
        description,
        Number(anonymous),
        hashToken(trackingToken),
        createdAt,
        Number(emailUpdates),
      );
    if (!existing)
      await addHistory(
        db,
        issueId,
        "created",
        anonymous ? null : actor?.id || null,
        {
          to: "open",
          note: "Report received.",
        },
      );
  });
  return {
    report: presentReport(
      await db.prepare("SELECT * FROM reports WHERE id = ?").get(reportId),
    ),
    issue: presentIssue(await findIssue(db, issueId)),
    trackingToken,
  };
}
export async function listMyReports(db, actor, limit, offset) {
  const rows = await db
    .prepare(
      `SELECT r.*, i.status AS issue_status, i.urgency, l.name AS location_name
    FROM reports r JOIN issues i ON i.id = r.issue_id JOIN locations l ON l.id = r.location_id
    WHERE r.user_id = ? AND r.archived_at IS NULL ORDER BY r.created_at DESC, r.id LIMIT ? OFFSET ?`,
    )
    .all(actor.id, limit, offset);
  return {
    items: rows.map((row) => ({
      ...presentReport(row),
      status: row.issue_status,
      urgency: row.urgency,
      locationName: row.location_name,
    })),
    total: (
      await db
        .prepare("SELECT COUNT(*) AS n FROM reports WHERE user_id = ? AND archived_at IS NULL")
        .get(actor.id)
    ).n,
    limit,
    offset,
  };
}
async function reporterReport(db, reportId, actor, token, { includeArchived = false } = {}) {
  const report = await db
    .prepare("SELECT * FROM reports WHERE id = ?")
    .get(reportId);
  const owned = Boolean(report && actor && report.user_id === actor.id);
  const hasValidToken =
    report &&
    typeof token === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(token) &&
    timingSafeEqual(
      Buffer.from(report.tracking_hash, "hex"),
      Buffer.from(hashToken(token), "hex"),
    );
  if (
    !report ||
    (!owned && !hasValidToken) ||
    (!includeArchived && report.archived_at)
  )
    fail(404, "NOT_FOUND", "Report not found.");
  return report;
}

export async function updateReport(db, reportId, input, actor, token) {
  fields(input, ["description", "rating"]);
  if (!Object.hasOwn(input, "description") && !Object.hasOwn(input, "rating"))
    fail(400, "EMPTY_PATCH", "Provide a description or rating to update.");
  return transaction(db, async () => {
    const report = await reporterReport(db, reportId, actor, token);
    const description =
      input.description === undefined
        ? report.description
        : text(input.description, "description", { min: 5, max: 4000 });
    const rating =
      input.rating === undefined
        ? report.rating
        : integer(input.rating, "rating", 1, 5);
    await db
      .prepare(
        "UPDATE reports SET description = ?, rating = ?, updated_at = ? WHERE id = ? AND archived_at IS NULL",
      )
      .run(description, rating, now(), reportId);
    return presentReport(
      await db.prepare("SELECT * FROM reports WHERE id = ?").get(reportId),
    );
  });
}

export async function archiveReport(db, reportId, actor, token) {
  return transaction(db, async () => {
    const report = await reporterReport(db, reportId, actor, token, {
      includeArchived: true,
    });
    if (!report.archived_at) {
      await db
        .prepare("UPDATE reports SET archived_at = ?, updated_at = ? WHERE id = ?")
        .run(now(), now(), reportId);
      await addHistory(
        db,
        report.issue_id,
        "report_archived",
        report.anonymous ? null : actor?.id || null,
        { note: "Report archived by its submitter." },
      );
    }
    return presentReport(
      await db.prepare("SELECT * FROM reports WHERE id = ?").get(reportId),
    );
  });
}

export async function trackReport(db, reportId, actor, token) {
  const report = await reporterReport(db, reportId, actor, token);
  const issue = presentIssue(await findIssue(db, report.issue_id));
  const updates = await db
    .prepare(
      `SELECT id, message, created_at AS \"createdAt\" FROM issue_updates
    WHERE issue_id = ? ORDER BY created_at, id`,
    )
    .all(report.issue_id);
  const timeline = await db
    .prepare(
      `SELECT event, from_status AS \"fromStatus\", to_status AS \"toStatus\",
    note, created_at AS \"createdAt\" FROM status_history
    WHERE issue_id = ? AND event IN ('created', 'status_changed') ORDER BY created_at, id`,
    )
    .all(report.issue_id);
  return {
    report: presentReport(report),
    issue: {
      id: issue.id,
      title: issue.title,
      category: issue.category,
      department: issue.department,
      status: issue.status,
      urgency: issue.urgency,
      reviewStatus: issue.reviewStatus,
      triageReason: issue.triageReason,
      location: issue.location,
      updatedAt: issue.updatedAt,
    },
    updates,
    timeline,
  };
}
export async function listIssues(db, actor, query, limit, offset) {
  const conditions = [
    "i.merged_into IS NULL",
    "i.location_id IN (SELECT id FROM locations WHERE school_id=?)",
    "EXISTS (SELECT 1 FROM reports r WHERE r.issue_id=i.id AND r.archived_at IS NULL)",
  ];
  const args = [actor.schoolId];
  if (actor.role === "staff") {
    conditions.push("i.department = ?");
    args.push(actor.department);
  }
  for (const [field, allowed] of [
    ["status", STATUSES],
    ["category", CATEGORIES],
    ["urgency", URGENCIES],
    ["reviewStatus", ["needs_review", "reviewed"]],
  ]) {
    if (query[field] !== undefined) {
      choice(query[field], field, allowed);
      conditions.push(
        `i.${field === "reviewStatus" ? "review_status" : field} = ?`,
      );
      args.push(query[field]);
    }
  }
  if (query.locationId !== undefined) {
    conditions.push("i.location_id = ?");
    args.push(
      text(query.locationId, "locationId", {
        max: 80,
      }),
    );
  }
  if (query.q !== undefined) {
    conditions.push("strpos(lower(i.title),lower(?)) > 0");
    args.push(
      text(query.q, "q", {
        min: 0,
        max: 160,
      }),
    );
  }
  const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
  const items = (
    await db
      .prepare(
        `${issueQuery}${where}
    ORDER BY CASE i.urgency WHEN 'urgent' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,
    i.created_at ASC, i.id LIMIT ? OFFSET ?`,
      )
      .all(...args, limit, offset)
  ).map(presentIssue);
  const total = (
    await db.prepare(`SELECT COUNT(*) AS n FROM issues i${where}`).get(...args)
  ).n;
  return {
    items,
    total,
    limit,
    offset,
  };
}
export async function issueDetail(db, id, actor) {
  const issue = await authorizeIssue(db, id, actor);
  const reports = (
    await db
      .prepare(
        `SELECT r.*, u.display_name FROM reports r
    LEFT JOIN users u ON u.id = r.user_id WHERE r.issue_id = ? ORDER BY r.created_at, r.id`,
      )
      .all(id)
  ).map((row) => ({
    ...presentReport(row),
    reporter: row.anonymous
      ? null
      : {
          displayName: row.display_name,
        },
  }));
  const tickets = (
    await db
      .prepare(
        "SELECT * FROM tickets WHERE issue_id = ? ORDER BY created_at, id",
      )
      .all(id)
  ).map(presentTicket);
  const history = await db
    .prepare(
      `SELECT id, ticket_id AS \"ticketId\", event, actor_id AS \"actorId\",
    from_status AS \"fromStatus\", to_status AS \"toStatus\", note, created_at AS \"createdAt\"
    FROM status_history WHERE issue_id = ? ORDER BY created_at, id`,
    )
    .all(id);
  const updates = await db
    .prepare(
      `SELECT id, author_id AS \"authorId\", message, created_at AS \"createdAt\"
    FROM issue_updates WHERE issue_id = ? ORDER BY created_at, id`,
    )
    .all(id);
  return {
    ...presentIssue(issue),
    reports,
    tickets,
    history,
    updates,
  };
}
export async function listStaff(db, actor) {
  const where =
    actor.role === "admin"
      ? "role IN ('staff', 'admin')"
      : "role = 'staff' AND department = ?";
  return await db
    .prepare(
      `SELECT id, display_name AS \"displayName\", role, department FROM users WHERE school_id=? AND (${where}) ORDER BY display_name`,
    )
    .all(actor.schoolId, ...(actor.role === "admin" ? [] : [actor.department]));
}
async function patchIssueImpl(db, id, input, actor) {
  const issue = await authorizeIssue(db, id, actor);
  fields(input, [
    "title",
    "category",
    "urgency",
    "triageReason",
    "assigneeId",
    "publicVisible",
  ]);
  if (!Object.keys(input).length)
    fail(400, "INVALID_BODY", "At least one field is required.");
  const title =
    input.title === undefined
      ? issue.title
      : text(input.title, "title", {
          max: 160,
        });
  const category =
    input.category === undefined
      ? issue.category
      : choice(input.category, "category", CATEGORIES);
  const department = departmentFor(category);
  if (actor.role === "staff" && department !== actor.department) {
    fail(
      403,
      "FORBIDDEN",
      "Only an admin can transfer an issue to another department.",
    );
  }
  const urgency =
    input.urgency === undefined
      ? issue.urgency
      : choice(input.urgency, "urgency", URGENCIES);
  const reason =
    input.triageReason === undefined
      ? issue.triage_reason
      : text(input.triageReason, "triageReason", {
          max: 500,
        });
  const publicVisible =
    input.publicVisible === undefined
      ? issue.public_visible
      : Number(boolean(input.publicVisible, "publicVisible"));
  let assigneeId =
    input.assigneeId === undefined ? issue.assignee_id : input.assigneeId;
  if (department !== issue.department && input.assigneeId === undefined)
    assigneeId = null;
  if (assigneeId !== null) {
    text(assigneeId, "assigneeId", {
      max: 80,
    });
    const owner = await db
      .prepare("SELECT role, department, school_id FROM users WHERE id = ?")
      .get(assigneeId);
    if (
      !owner ||
      owner.school_id !== actor.schoolId ||
      (owner.role !== "admin" &&
        (owner.role !== "staff" || owner.department !== department))
    ) {
      fail(
        400,
        "INVALID_ASSIGNEE",
        "Choose a staff member from the issue department or an admin.",
      );
    }
  }
  await transaction(db, async () => {
    await db
      .prepare(
        `UPDATE issues SET title = ?, category = ?, department = ?, urgency = ?, triage_reason = ?,
      assignee_id = ?, public_visible = ?, manual_override=1, updated_at = ? WHERE id = ?`,
      )
      .run(
        title,
        category,
        department,
        urgency,
        reason,
        assigneeId,
        publicVisible,
        now(),
        id,
      );
    await db
      .prepare(
        "UPDATE tickets SET urgency = ?, updated_at = ? WHERE issue_id = ? AND status != 'cancelled'",
      )
      .run(urgency, now(), id);
    await addHistory(db, id, "issue_edited", actor.id, {
      note: JSON.stringify({
        title,
        category,
        urgency,
        reason,
        assigneeId,
      }),
    });
  });
  return await issueDetail(db, id, actor);
}
async function changeStatusImpl(db, id, input, actor) {
  const issue = await authorizeIssue(db, id, actor);
  fields(input, ["status", "message"], ["status"]);
  const status = choice(input.status, "status", STATUSES);
  const message =
    input.message === undefined
      ? ""
      : text(input.message, "message", {
          max: 2000,
        });
  if (status === issue.status) return await issueDetail(db, id, actor);
  const transitions = {
    open: ["acknowledged"],
    acknowledged: ["resolved", "open"],
    resolved: ["open"],
  };
  if (!transitions[issue.status].includes(status)) {
    fail(
      409,
      "INVALID_TRANSITION",
      `Cannot change ${issue.status} directly to ${status}.`,
    );
  }
  await transaction(db, async () => {
    await db
      .prepare("UPDATE issues SET status = ?, updated_at = ? WHERE id = ?")
      .run(status, now(), id);
    const activeTickets = await db
      .prepare(
        "SELECT id, status FROM tickets WHERE issue_id = ? AND status != 'cancelled'",
      )
      .all(id);
    await db
      .prepare(
        "UPDATE tickets SET status = ?, updated_at = ? WHERE issue_id = ? AND status != 'cancelled'",
      )
      .run(status, now(), id);
    await addHistory(db, id, "status_changed", actor.id, {
      from: issue.status,
      to: status,
      note: message,
    });
    for (const ticket of activeTickets) {
      await addHistory(db, id, "ticket_status_changed", actor.id, {
        ticketId: ticket.id,
        from: ticket.status,
        to: status,
      });
    }
    if (message) await insertUpdate(db, id, actor.id, message);
  });
  return await issueDetail(db, id, actor);
}
async function insertUpdate(db, issueId, authorId, message) {
  const id = randomUUID();
  const createdAt = now();
  await db
    .prepare(
      "INSERT INTO issue_updates(id, issue_id, author_id, message, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(id, issueId, authorId, message, createdAt);
  await db
    .prepare(
      `INSERT INTO notification_outbox(id,update_id,user_id,issue_id,created_at,updated_at)
    SELECT gen_random_uuid()::text, ?, user_id, ?, ?, ? FROM reports
      WHERE issue_id = ? AND archived_at IS NULL AND email_updates = 1 AND user_id IS NOT NULL GROUP BY user_id ON CONFLICT DO NOTHING`,
    )
    .run(id, issueId, createdAt, createdAt, issueId);
  return {
    id,
    issueId,
    message,
    createdAt,
  };
}
async function addUpdateImpl(db, id, input, actor) {
  await authorizeIssue(db, id, actor);
  fields(input, ["message"], ["message"]);
  return await transaction(
    db,
    async () =>
      await insertUpdate(
        db,
        id,
        actor.id,
        text(input.message, "message", {
          max: 2000,
        }),
      ),
  );
}
async function triageReportImpl(
  db,
  reportId,
  input,
  actor,
  { source = "staff", toolsUsed = null } = {},
) {
  const report = await db
    .prepare("SELECT * FROM reports WHERE id = ? AND archived_at IS NULL")
    .get(reportId);
  if (!report) fail(404, "NOT_FOUND", "Report not found.");
  const issue = await authorizeIssue(db, report.issue_id, actor);
  fields(
    input,
    [
      "category",
      "subcategory",
      "sentiment",
      "urgency",
      "reason",
      "needsReview",
    ],
    [
      "category",
      "subcategory",
      "sentiment",
      "urgency",
      "reason",
      "needsReview",
    ],
  );
  const result = {
    category: choice(input.category, "category", CATEGORIES),
    subcategory: text(input.subcategory, "subcategory", {
      max: 80,
    }),
    sentiment: choice(input.sentiment, "sentiment", [
      "negative",
      "neutral",
      "positive",
    ]),
    urgency: choice(input.urgency, "urgency", URGENCIES),
    reason: text(input.reason, "reason", {
      max: 500,
    }),
    needsReview: boolean(input.needsReview, "needsReview"),
    source,
    ...(Array.isArray(toolsUsed) && toolsUsed.length ? { toolsUsed } : {}),
  };
  const department = departmentFor(result.category);
  if (actor.role === "staff" && department !== actor.department)
    fail(403, "FORBIDDEN", "Only an admin can transfer departments.");
  await transaction(db, async () => {
    await db
      .prepare(
        "UPDATE reports SET triage_status = ?, triage_json = ? WHERE id = ?",
      )
      .run(
        result.needsReview ? "needs_review" : "reviewed",
        JSON.stringify(result),
        reportId,
      );
    if (source === "staff")
      await db
        .prepare("UPDATE issues SET manual_override=1 WHERE id=?")
        .run(issue.id);
    await db
      .prepare(
        `UPDATE issues SET category = ?, department = ?, urgency = ?, review_status = ?, triage_reason = ?,
      assignee_id = ?, updated_at = ? WHERE id = ?`,
      )
      .run(
        result.category,
        department,
        result.urgency,
        result.needsReview ? "needs_review" : "reviewed",
        result.reason,
        department === issue.department ? issue.assignee_id : null,
        now(),
        issue.id,
      );
    await db
      .prepare(
        "UPDATE tickets SET urgency = ?, updated_at = ? WHERE issue_id = ? AND status != 'cancelled'",
      )
      .run(result.urgency, now(), issue.id);
    await addHistory(db, issue.id, "triage_edited", actor.id, {
      note: JSON.stringify(result),
    });
  });
  return presentReport(
    await db.prepare("SELECT * FROM reports WHERE id = ?").get(reportId),
  );
}
async function createTicketImpl(
  db,
  issueId,
  input,
  actor,
  { source = "staff", toolsUsed = null } = {},
) {
  await authorizeIssue(db, issueId, actor);
  fields(input, ["reason"], ["reason"]);
  const reason = text(input.reason, "reason", {
    max: 500,
  });
  return await transaction(db, async () => {
    const issue = await findIssue(db, issueId);
    if (issue.category !== "facilities")
      fail(
        409,
        "NOT_MAINTENANCE",
        "Maintenance tickets are for facilities issues.",
      );
    if (issue.status === "resolved")
      fail(409, "ISSUE_RESOLVED", "Reopen the issue before creating a ticket.");
    const existing = await db
      .prepare(
        "SELECT * FROM tickets WHERE issue_id = ? AND status != 'cancelled'",
      )
      .get(issueId);
    if (existing)
      return {
        ticket: presentTicket(existing),
        created: false,
      };
    const id = randomUUID();
    const createdAt = now();
    await db
      .prepare(
        `INSERT INTO tickets
      (id, issue_id, status, urgency, source, reason, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        issueId,
        issue.status,
        issue.urgency,
        source,
        reason,
        actor.id,
        createdAt,
        createdAt,
      );
    await addHistory(db, issueId, "ticket_created", actor.id, {
      ticketId: id,
      to: issue.status,
      note: reason,
    });
    return {
      ticket: presentTicket(
        await db.prepare("SELECT * FROM tickets WHERE id = ?").get(id),
      ),
      created: true,
    };
  });
}
async function cancelTicketImpl(db, ticketId, input, actor) {
  fields(input, ["reason"], ["reason"]);
  const reason = text(input.reason, "reason", {
    max: 500,
  });
  const ticket = await db
    .prepare("SELECT * FROM tickets WHERE id = ?")
    .get(ticketId);
  if (!ticket) fail(404, "NOT_FOUND", "Ticket not found.");
  await authorizeIssue(db, ticket.issue_id, actor);
  if (ticket.status === "cancelled") return presentTicket(ticket);
  if (ticket.status === "resolved")
    fail(409, "TICKET_RESOLVED", "A resolved ticket cannot be cancelled.");
  await transaction(db, async () => {
    await db
      .prepare(
        "UPDATE tickets SET status = 'cancelled', updated_at = ? WHERE id = ?",
      )
      .run(now(), ticketId);
    await addHistory(db, ticket.issue_id, "ticket_cancelled", actor.id, {
      ticketId,
      from: ticket.status,
      to: "cancelled",
      note: reason,
    });
  });
  return presentTicket(
    await db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId),
  );
}

export const createReport = (db, ...args) =>
  transaction(db, () => createReportImpl(db, ...args));

export const patchIssue = (db, ...args) =>
  transaction(db, () => patchIssueImpl(db, ...args));

export const changeStatus = (db, ...args) =>
  transaction(db, () => changeStatusImpl(db, ...args));

export const addUpdate = (db, ...args) =>
  transaction(db, () => addUpdateImpl(db, ...args));

export const triageReport = (db, ...args) =>
  transaction(db, () => triageReportImpl(db, ...args));

export const createTicket = (db, ...args) =>
  transaction(db, () => createTicketImpl(db, ...args));

export const cancelTicket = (db, ...args) =>
  transaction(db, () => cancelTicketImpl(db, ...args));
