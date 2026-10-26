export function startScheduler(
  db,
  { ai, mailer, env = process.env, logger = console } = {},
) {
  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      await ai.drain();
      const admin = env.SCHEDULER_USER_EMAIL
        ? await db
            .prepare(
              "SELECT id,role,department FROM users WHERE email=? AND role='admin'",
            )
            .get(env.SCHEDULER_USER_EMAIL)
        : null;
      if (admin) await mailer.flush(admin);
      if (env.WEEKLY_SUMMARY_ENABLED !== "1" || !ai.enabled || !admin) return;
      const end = new Date();
      end.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7));
      const start = new Date(end.getTime() - 7 * 86400000);
      for (const category of ["facilities", "dining", "events", "other"]) {
        const key = `summary:${end.toISOString()}:${category}`;
        const old = await db
          .prepare("SELECT * FROM scheduled_runs WHERE run_key=?")
          .get(key);
        if (
          old?.status === "succeeded" ||
          old?.attempts >= 3 ||
          (old?.status === "running" &&
            Date.now() - Date.parse(old.updated_at) < 3600000)
        )
          continue;
        await db
          .prepare(
            `INSERT INTO scheduled_runs(run_key,status,updated_at) VALUES (?,'running',?)
          ON CONFLICT(run_key) DO UPDATE SET status='running',updated_at=excluded.updated_at`,
          )
          .run(key, new Date().toISOString());
        await db
          .prepare(
            "UPDATE scheduled_runs SET attempts=attempts+1 WHERE run_key=?",
          )
          .run(key);
        try {
          await ai.summary(admin, {
            start: start.toISOString(),
            end: end.toISOString(),
            category,
          });
          await db
            .prepare(
              "UPDATE scheduled_runs SET status='succeeded',error_code=NULL WHERE run_key=?",
            )
            .run(key);
        } catch (error) {
          await db
            .prepare(
              "UPDATE scheduled_runs SET status=?,error_code=? WHERE run_key=?",
            )
            .run(
              error.code === "NO_DATA" ? "succeeded" : "failed",
              error.code || "SUMMARY_FAILED",
              key,
            );
        }
      }
    } catch {
      logger.error({
        event: "background_tick_failed",
      });
    } finally {
      busy = false;
    }
  }
  const timer = setInterval(tick, 30000);
  timer.unref();
  return {
    tick,
    stop: () => clearInterval(timer),
  };
}
