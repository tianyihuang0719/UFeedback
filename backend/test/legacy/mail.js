import nodemailer from "nodemailer";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fail } from "../../src/errors.js";
export function createMailer(db, { env = process.env, transport } = {}) {
  const smtp = Boolean(
    env.SMTP_HOST && env.SMTP_FROM && env.SMTP_USER && env.SMTP_PASSWORD,
  );
  const allowed = new Set(
    (env.SMTP_RECIPIENT_ALLOWLIST || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
  const sender = env.SMTP_FROM || "UFeedback <preview@ufeedback.invalid>";
  const mail =
    transport ||
    (smtp
      ? nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT || 587),
          secure: Number(env.SMTP_PORT || 587) === 465,
          requireTLS: Number(env.SMTP_PORT || 587) !== 465,
          auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASSWORD,
          },
          connectionTimeout: 10000,
          socketTimeout: 15000,
        })
      : nodemailer.createTransport({
          streamTransport: true,
          buffer: true,
          newline: "unix",
        }));
  const directory = resolve(env.MAIL_PREVIEW_DIR || "./data/mail-preview");
  let flushing = false;
  return {
    mode: smtp ? "smtp_allowlist" : "local_preview",
    async flush(actor) {
      if (flushing)
        fail(409, "OUTBOX_BUSY", "Notifications are already being processed.");
      flushing = true;
      try {
        const department = actor.role === "admin" ? "" : " AND i.department=?";
        const args = actor.role === "admin" ? [] : [actor.department];
        const rows = await db
          .prepare(
            `SELECT n.*,u.email,i.title,up.message FROM notification_outbox n
        JOIN users u ON u.id=n.user_id JOIN issues i ON i.id=n.issue_id JOIN issue_updates up ON up.id=n.update_id
        WHERE n.status IN ('pending','failed') AND n.attempts<3${department} ORDER BY n.created_at LIMIT 20`,
          )
          .all(...args);
        const result = {
          sent: 0,
          preview: 0,
          failed: 0,
          blocked: 0,
        };
        for (const row of rows) {
          let status;
          let errorCode = null;
          try {
            if (smtp && !allowed.has(row.email.toLowerCase())) {
              status = "blocked";
              errorCode = "RECIPIENT_NOT_ALLOWLISTED";
            } else {
              const info = await mail.sendMail({
                from: sender,
                to: row.email,
                subject: `UFeedback update: ${row.title.replace(/[\r\n]/g, " ").slice(0, 100)}`,
                text: `${row.message}\n\nSign in to UFeedback to view your report.`,
                disableFileAccess: true,
                disableUrlAccess: true,
              });
              if (!smtp) {
                mkdirSync(directory, {
                  recursive: true,
                });
                writeFileSync(join(directory, `${row.id}.eml`), info.message, {
                  mode: 0o600,
                });
              }
              status = smtp ? "sent" : "preview";
            }
          } catch {
            status = "failed";
            errorCode = "DELIVERY_FAILED";
          }
          await db
            .prepare(
              "UPDATE notification_outbox SET status=?,attempts=attempts+1,error_code=?,updated_at=? WHERE id=?",
            )
            .run(status, errorCode, new Date().toISOString(), row.id);
          result[status]++;
        }
        return result;
      } finally {
        flushing = false;
      }
    },
    async list(actor) {
      const scope = actor.role === "admin" ? "" : " WHERE i.department=?";
      return await db
        .prepare(
          `SELECT n.id,n.issue_id AS issueId,n.status,n.attempts,n.error_code AS \"errorCode\",n.created_at AS \"createdAt\"
        FROM notification_outbox n JOIN issues i ON i.id=n.issue_id${scope} ORDER BY n.created_at DESC LIMIT 100`,
        )
        .all(...(actor.role === "admin" ? [] : [actor.department]));
    },
    async retry(actor, id) {
      const row = await db
        .prepare(
          "SELECT n.*,i.department FROM notification_outbox n JOIN issues i ON i.id=n.issue_id WHERE n.id=?",
        )
        .get(id);
      if (!row) fail(404, "NOT_FOUND", "Notification not found.");
      if (actor.role !== "admin" && actor.department !== row.department)
        fail(403, "FORBIDDEN", "Another department owns this update.");
      if (row.status === "sent")
        fail(409, "ALREADY_SENT", "This notification was already sent.");
      await db
        .prepare(
          "UPDATE notification_outbox SET status='pending',attempts=0,error_code=NULL WHERE id=?",
        )
        .run(id);
      return {
        status: "pending",
      };
    },
  };
}
