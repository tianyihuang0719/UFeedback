import { transaction } from "./db.js";
import { randomUUID } from "node:crypto";
import { CATEGORIES, choice, fail, fields, text } from "./errors.js";
export function dateRange(query) {
  const parse = (value, name) => {
    if (
      typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{3})?Z)?$/.test(value)
    ) {
      fail(400, "INVALID_DATE", `${name} must be a UTC ISO date or timestamp.`);
    }
    const date = new Date(value);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value.slice(0, 10)
    ) {
      fail(400, "INVALID_DATE", `${name} must be a real calendar date.`);
    }
    return date;
  };
  const end = query.end === undefined ? new Date() : parse(query.end, "end");
  const start =
    query.start === undefined
      ? new Date(end.getTime() - 7 * 86400000)
      : parse(query.start, "start");
  const duration = end - start;
  if (duration <= 0 || duration > 366 * 86400000)
    fail(
      400,
      "INVALID_DATE_RANGE",
      "Use a range of more than 0 and at most 366 days.",
    );
  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}
export function statsScope(actor, query) {
  const range = dateRange(query);
  let category =
    query.category === undefined
      ? null
      : choice(query.category, "category", CATEGORIES);
  if (actor.role === "staff") {
    const ownCategory =
      actor.department === "general" ? "other" : actor.department;
    if (category && category !== ownCategory)
      fail(403, "FORBIDDEN", "Statistics are limited to your department.");
    category = ownCategory;
  }
  return { ...range, category };
}

export async function getFeedbackStats(db, actor, query) {
  const { category, ...range } = statsScope(actor, query);
  const where = `i.location_id IN (SELECT id FROM locations WHERE school_id=?) AND r.archived_at IS NULL AND r.created_at >= ? AND r.created_at < ?${category ? " AND i.category = ?" : ""}`;
  const args = [
    actor.schoolId,
    range.start,
    range.end,
    ...(category ? [category] : []),
  ];
  const totals = await db
    .prepare(
      `SELECT COUNT(*) AS \"reportCount\", COUNT(DISTINCT r.issue_id) AS \"issueCount\",
    AVG(r.rating)::double precision AS \"averageRating\" FROM reports r JOIN issues i ON i.id = r.issue_id WHERE ${where}`,
    )
    .get(...args);
  const byCategory = await db
    .prepare(
      `SELECT i.category, COUNT(*) AS \"reportCount\", AVG(r.rating)::double precision AS \"averageRating\"
    FROM reports r JOIN issues i ON i.id = r.issue_id WHERE ${where} GROUP BY i.category ORDER BY "reportCount" DESC, i.category`,
    )
    .all(...args);
  const daily = await db
    .prepare(
      `SELECT substr(r.created_at, 1, 10) AS date, COUNT(*) AS \"reportCount\", AVG(r.rating)::double precision AS \"averageRating\"
    FROM reports r JOIN issues i ON i.id = r.issue_id WHERE ${where} GROUP BY date ORDER BY date`,
    )
    .all(...args);
  const byStatus = await db
    .prepare(
      `SELECT i.status, COUNT(DISTINCT i.id) AS \"issueCount\"
    FROM reports r JOIN issues i ON i.id = r.issue_id WHERE ${where} GROUP BY i.status ORDER BY i.status`,
    )
    .all(...args);
  const topIssues = await db
    .prepare(
      `SELECT i.id, i.title, i.category, i.status, i.urgency, l.name AS \"locationName\",
    COUNT(*) AS \"reportCount\", AVG(r.rating)::double precision AS \"averageRating\" FROM reports r
    JOIN issues i ON i.id = r.issue_id JOIN locations l ON l.id = i.location_id
    WHERE ${where} GROUP BY i.id,l.name ORDER BY CASE i.urgency WHEN 'urgent' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,
    "reportCount" DESC, "averageRating" ASC, i.id LIMIT 10`,
    )
    .all(...args);
  return {
    ...range,
    category,
    ...totals,
    byCategory,
    daily,
    byStatus,
    topIssues,
  };
}
function presentSummary(row) {
  return {
    id: row.id,
    start: row.start_at,
    end: row.end_at,
    category: row.category,
    content: row.content,
    stats: JSON.parse(row.stats_json),
    source: row.source,
    status: row.status,
    createdAt: row.created_at,
    publishedAt: row.published_at,
    evidence: row.evidence_json ? JSON.parse(row.evidence_json) : null,
  };
}
export async function listSummaries(db, actor, limit, offset) {
  const category = actor.department === "general" ? "other" : actor.department;
  const where =
    " WHERE school_id=?" + (actor.role === "staff" ? " AND category = ?" : "");
  const args = [actor.schoolId, ...(actor.role === "staff" ? [category] : [])];
  return {
    items: (
      await db
        .prepare(
          `SELECT * FROM weekly_summaries${where} ORDER BY created_at DESC, id LIMIT ? OFFSET ?`,
        )
        .all(...args, limit, offset)
    ).map(presentSummary),
    total: (
      await db
        .prepare(`SELECT COUNT(*) AS n FROM weekly_summaries${where}`)
        .get(...args)
    ).n,
    limit,
    offset,
  };
}
async function insertSummary(db, actor, content, stats) {
  const id = randomUUID();
  await db
    .prepare(
      `INSERT INTO weekly_summaries
    (id, start_at, end_at, category, content, stats_json, source, created_by, created_at, school_id)
    VALUES (?, ?, ?, ?, ?, ?, 'staff', ?, ?, ?)`,
    )
    .run(
      id,
      stats.start,
      stats.end,
      stats.category,
      content,
      JSON.stringify(stats),
      actor.id,
      new Date().toISOString(),
      actor.schoolId,
    );
  return presentSummary(
    await db.prepare("SELECT * FROM weekly_summaries WHERE id = ?").get(id),
  );
}
async function publishSummaryImpl(db, actor, id) {
  const row = await db
    .prepare("SELECT * FROM weekly_summaries WHERE id = ?")
    .get(id);
  if (!row || row.school_id !== actor.schoolId)
    fail(404, "NOT_FOUND", "Summary not found.");
  const category = actor.department === "general" ? "other" : actor.department;
  if (actor.role === "staff" && row.category !== category)
    fail(403, "FORBIDDEN", "This summary belongs to another department.");
  if (row.status !== "published") {
    await db
      .prepare(
        "UPDATE weekly_summaries SET status = 'published', published_at = ? WHERE id = ?",
      )
      .run(new Date().toISOString(), id);
  }
  return presentSummary(
    await db.prepare("SELECT * FROM weekly_summaries WHERE id = ?").get(id),
  );
}

export async function createSummary(
  db,
  actor,
  input,
  readStats = (who, query) => getFeedbackStats(db, who, query),
) {
  fields(input, ["start", "end", "category", "content"], ["content"]);
  const content = text(input.content, "content", { max: 12000 });
  const { start, end, category } = input;
  const stats = await readStats(actor, {
    ...(start === undefined ? {} : { start }),
    ...(end === undefined ? {} : { end }),
    ...(category === undefined ? {} : { category }),
  });
  return transaction(db, () => insertSummary(db, actor, content, stats));
}

export const publishSummary = (db, ...args) =>
  transaction(db, () => publishSummaryImpl(db, ...args));
