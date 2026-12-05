import { randomUUID } from "node:crypto";
import sharp from "sharp";
import QRCode from "qrcode";
import { authorizeIssue, trackReport } from "./domain.js";
import { fail, fields, text } from "./errors.js";
import { transaction } from "./db.js";
import { createStorage } from "./storage.js";
export async function authorizeReport(db, reportId, actor, token) {
  const row = await db
    .prepare("SELECT * FROM reports WHERE id = ?")
    .get(reportId);
  if (!row) fail(404, "NOT_FOUND", "Report not found.");
  if (
    row.archived_at &&
    (!actor || !["staff", "admin"].includes(actor.role))
  )
    fail(404, "NOT_FOUND", "Report not found.");
  if (actor?.id && row.user_id === actor.id) return row;
  if (token) {
    try {
      await trackReport(db, reportId, actor, token);
      return row;
    } catch (error) {
      if (!actor || !["staff", "admin"].includes(actor.role)) throw error;
    }
  }
  if (actor && ["staff", "admin"].includes(actor.role))
    await authorizeIssue(db, row.issue_id, actor);
  else await trackReport(db, reportId, actor, token);
  return row;
}
export function createPhotoStore(
  db,
  directory = "./data/uploads",
  storage = createStorage({}, directory),
) {
  return {
    async list(reportId, actor, token) {
      await authorizeReport(db, reportId, actor, token);
      return await db
        .prepare(
          'SELECT id, bytes, created_at AS "createdAt" FROM photos WHERE report_id = ? ORDER BY created_at,id',
        )
        .all(reportId);
    },
    async add(reportId, file, actor, token) {
      await authorizeReport(db, reportId, actor, token);
      if (!file)
        fail(400, "PHOTO_REQUIRED", "Choose one JPEG, PNG or WebP photo.");
      let buffer;
      try {
        const image = sharp(file.buffer, {
          limitInputPixels: 20000000,
          failOn: "warning",
        });
        const metadata = await image.metadata();
        if (
          !["jpeg", "png", "webp"].includes(metadata.format) ||
          (metadata.pages || 1) > 1
        )
          throw new Error("unsupported");
        buffer = await image
          .rotate()
          .resize({
            width: 1600,
            height: 1600,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({
            quality: 80,
          })
          .toBuffer();
      } catch {
        fail(
          400,
          "INVALID_PHOTO",
          "Use a valid, non-animated JPEG, PNG or WebP image under 20 megapixels.",
        );
      }
      const id = randomUUID();
      const key = `${id}.webp`;
      await storage.put(key, buffer);
      try {
        await transaction(db, async () => {
          if (
            (
              await db
                .prepare("SELECT COUNT(*) AS n FROM photos WHERE report_id = ?")
                .get(reportId)
            ).n >= 3
          )
            fail(
              409,
              "PHOTO_LIMIT",
              "Each report can have at most three photos.",
            );
          await db
            .prepare(
              "INSERT INTO photos(id,report_id,file_key,bytes,created_at) VALUES (?,?,?,?,?)",
            )
            .run(id, reportId, key, buffer.length, new Date().toISOString());
        });
      } catch (error) {
        await storage.remove(key).catch(() => {});
        throw error;
      }
      return {
        id,
        bytes: buffer.length,
      };
    },
    async read(id, actor, token) {
      const row = await db.prepare("SELECT * FROM photos WHERE id = ?").get(id);
      if (!row) fail(404, "NOT_FOUND", "Photo not found.");
      await authorizeReport(db, row.report_id, actor, token);
      return storage.read(row.file_key);
    },
  };
}
export async function locationQR(db, locationId, publicAppUrl) {
  const location = await db
    .prepare("SELECT id,school_id FROM locations WHERE id=? AND active=1")
    .get(locationId);
  if (!location) fail(404, "NOT_FOUND", "Location not found.");
  const url = new URL(publicAppUrl);
  url.hash = `/report?school=${encodeURIComponent(location.school_id)}&location=${encodeURIComponent(locationId)}`;
  return QRCode.toString(url.href, {
    type: "svg",
    margin: 2,
    width: 260,
    errorCorrectionLevel: "M",
  });
}
export async function similarIssues(db, query) {
  const location = text(query.locationId, "locationId", {
    max: 80,
  });
  const search =
    query.text === undefined
      ? ""
      : text(query.text, "text", {
          min: 0,
          max: 4000,
        });
  const terms = new Set(search.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []);
  return (
    await db
      .prepare(
        `SELECT i.id,i.title,i.category,i.status,i.urgency,
    (SELECT COUNT(*) FROM reports r WHERE r.issue_id=i.id AND r.archived_at IS NULL) AS \"reportCount\"
    FROM issues i WHERE i.location_id=? AND i.public_visible=1 AND i.status!='resolved' AND i.merged_into IS NULL
    AND EXISTS (SELECT 1 FROM reports active WHERE active.issue_id=i.id AND active.archived_at IS NULL) LIMIT 100`,
      )
      .all(location)
  )
    .map((row) => ({
      ...row,
      score: [...terms].filter((term) => row.title.toLowerCase().includes(term))
        .length,
    }))
    .filter((row) => !terms.size || row.score > 0)
    .sort((a, b) => b.score - a.score || b.reportCount - a.reportCount)
    .slice(0, 5)
    .map(({ score, ...row }) => row);
}
async function mergeIssuesImpl(db, sourceId, input, actor) {
  fields(input, ["targetIssueId"], ["targetIssueId"]);
  const source = await authorizeIssue(db, sourceId, actor);
  const target = await authorizeIssue(
    db,
    text(input.targetIssueId, "targetIssueId", {
      max: 80,
    }),
    actor,
  );
  if (
    source.id === target.id ||
    source.location_id !== target.location_id ||
    source.department !== target.department ||
    source.merged_into ||
    target.merged_into ||
    target.status === "resolved"
  )
    fail(
      409,
      "INVALID_MERGE",
      "Choose another open issue at the same location and department.",
    );
  await transaction(db, async () => {
    const sourceTickets = await db
      .prepare("SELECT * FROM tickets WHERE issue_id=? AND status!='cancelled'")
      .all(source.id);
    const current = await db
      .prepare(
        "SELECT id FROM tickets WHERE issue_id=? AND status!='cancelled'",
      )
      .get(target.id);
    for (const ticket of sourceTickets) {
      if (current)
        await db
          .prepare(
            "UPDATE tickets SET status='cancelled',updated_at=? WHERE id=?",
          )
          .run(new Date().toISOString(), ticket.id);
      else
        await db
          .prepare(
            "UPDATE tickets SET status=?,urgency=?,updated_at=? WHERE id=?",
          )
          .run(
            target.status,
            target.urgency,
            new Date().toISOString(),
            ticket.id,
          );
    }
    await db
      .prepare("UPDATE reports SET issue_id=? WHERE issue_id=?")
      .run(target.id, source.id);
    await db
      .prepare("UPDATE tickets SET issue_id=? WHERE issue_id=?")
      .run(target.id, source.id);
    await db
      .prepare("UPDATE issue_updates SET issue_id=? WHERE issue_id=?")
      .run(target.id, source.id);
    await db
      .prepare("UPDATE notification_outbox SET issue_id=? WHERE issue_id=?")
      .run(target.id, source.id);
    await db
      .prepare("UPDATE status_history SET issue_id=? WHERE issue_id=?")
      .run(target.id, source.id);
    await db
      .prepare(
        "UPDATE issues SET merged_into=?,public_visible=0,updated_at=? WHERE id=?",
      )
      .run(target.id, new Date().toISOString(), source.id);
    await db
      .prepare(
        `INSERT INTO status_history(id,issue_id,actor_id,event,note,created_at) VALUES (?,?,?,'issues_merged',?,?)`,
      )
      .run(
        randomUUID(),
        target.id,
        actor.id,
        `Merged issue ${source.id}; duplicate tickets retained as cancelled audit records.`,
        new Date().toISOString(),
      );
  });
  return {
    issueId: target.id,
    mergedIssueId: source.id,
  };
}

export const mergeIssues = (db, ...args) =>
  transaction(db, () => mergeIssuesImpl(db, ...args));
