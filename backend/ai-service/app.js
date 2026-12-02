import express from "express";
import { httpApp, finishHttp } from "../src/http.js";
import { callService, serviceConfig } from "../src/services.js";
import { fail, fields } from "../src/errors.js";
import { runTriage } from "../src/ai/triage.js";
import { createGroqProvider } from "./groq.js";

export function createAIApp({ env = process.env, provider = createGroqProvider({ env }) } = {}) {
  const feedback = serviceConfig("feedback", env),
    workflow = serviceConfig("workflow", env);
  const app = httpApp({ internalKey: serviceConfig("ai", env).key });
  app.get("/health", (_req, res) =>
    res.json({ status: "ok", service: "ai", configured: provider.enabled }),
  );
  app.use(express.json({ limit: "32kb" }));
  app.use("/api/staff", async (req, _res, next) => {
    const authorization = req.get("authorization");
    const { user } = await callService(feedback, "/api/auth/me", { authorization });
    if (!["staff", "admin"].includes(user.role))
      fail(403, "FORBIDDEN", "Staff access is required.");
    if (!provider.enabled) fail(503, "AI_NOT_CONFIGURED", "Configure Groq or use manual review.");
    req.user = user;
    next();
  });
  app.post("/api/staff/summaries/generate", async (req, res) => {
    const query = req.body || {};
    fields(query, ["start", "end", "category"]);
    const authorization = req.get("authorization");
    const { start, end, category } = await callService(workflow, "/internal/ai/summary-budget", {
      authorization,
      body: query,
    });
    const filter = new URLSearchParams({ start, end, ...(category ? { category } : {}) });
    const { stats, evidence } = await provider.summary(async () => {
      const snapshot = await callService(feedback, "/api/staff/stats?" + filter, { authorization });
      console.info({
        requestId: req.requestId,
        tool: "getFeedbackStats",
        service: "feedback",
        reportCount: snapshot.reportCount,
      });
      return snapshot;
    });
    const draft = await callService(workflow, "/internal/ai/summaries", {
      authorization,
      body: { scope: req.user, stats, evidence },
    });
    console.info({ requestId: req.requestId, service: "workflow", draftId: draft.id });
    res.status(201).json(draft);
  });
  app.post("/api/staff/reports/:id/ai", async (req, res) => {
    const base = "/internal/ai/reports/" + encodeURIComponent(req.params.id) + "/";
    const post = (operation, body) =>
      callService(workflow, base + operation, {
        authorization: req.get("authorization"),
        body,
      });
    res.json(
      await runTriage(provider, {
        begin: () => post("begin", {}),
        commit: async (lease, decision, tool) => {
          if (!tool) return post("complete", { lease, decision });
          const result = await post("createMaintenanceTicket", { lease, decision, tool });
          console.info({
            requestId: req.requestId,
            tool: "createMaintenanceTicket",
            service: "workflow",
            ticketId: result.ticket.id,
            created: result.created,
          });
          return result;
        },
        note: (lease, code) => post("note", { lease, code }),
      }),
    );
  });
  return finishHttp(app);
}
