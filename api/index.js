import { createApp } from "../backend/src/app.js";
import { openDatabase } from "../backend/src/db.js";
let application;
async function initialize() {
  const origin = new URL(process.env.PUBLIC_APP_URL).origin;
  if (!origin.startsWith("https://"))
    throw new Error("PUBLIC_APP_URL must use HTTPS.");
  const db = await openDatabase(undefined, { migrate: false });
  try {
    if (
      !(await db
        .prepare("SELECT id FROM ufeedback_app WHERE id='ufeedback'")
        .get())
    )
      throw new Error("Project setup is missing.");
  } catch (error) {
    await db.close();
    throw error;
  }
  const origins = [
    origin,
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ];
  // Zero-cost release: never opt in to paid model calls through inherited variables.
  return createApp({
    db,
    origins,
    trustProxy: true,
    env: { ...process.env, VERCEL: "1", AI_ENABLED: "0" },
  });
}
export default async function handler(req, res) {
  try {
    application ||= initialize().catch((error) => {
      application = null;
      throw error;
    });
    const app = await application;
    return app(req, res);
  } catch {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: {
          code: "SETUP_REQUIRED",
          message: "Service setup is incomplete. Please try again later.",
        },
      }),
    );
  }
}
