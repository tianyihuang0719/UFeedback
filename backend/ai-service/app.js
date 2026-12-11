import express from "express";
import { httpApp, finishHttp } from "../src/http.js";
import { callService, remoteAuth, serviceConfig } from "../src/services.js";
import { requireStaff } from "../src/auth.js";
import { mountOpenApi } from "../src/docs.js";
import { fail, fields } from "../src/errors.js";
import { runTriage } from "../src/ai/triage.js";
import { createGroqProvider } from "./groq.js";

export function createAIApp({ env = process.env, provider = createGroqProvider({ env }) } = {}) {
  const feedback = serviceConfig("feedback", env),
    workflow = serviceConfig("workflow", env);
  const app = httpApp({ internalKey: serviceConfig("ai", env).key, trustProxy: true });
  app.get("/health", (_req, res) =>
    res.json({ status: "ok", service: "ai", configured: provider.enabled }),
  );
  mountOpenApi(app, new URL("./openapi.yaml", import.meta.url));
  app.use(express.json({ limit: "32kb" }));
  app.use("/api/staff", remoteAuth(feedback), requireStaff, (_req, _res, next) => {
    if (!provider.enabled) fail(503, "AI_NOT_CONFIGURED", "Configure Groq or use manual review.");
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
    const toolsUsed = [];
    const { stats, evidence } = await provider.summary(async () => {
      const snapshot = await callService(feedback, "/api/staff/stats?" + filter, {
        authorization,
        forwardedFor: req.ip,
      });
      toolsUsed.push({
        tool: "getFeedbackStats",
        service: "feedback",
        args: { start, end, ...(category ? { category } : {}) },
      });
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
      body: { scope: req.user, stats, evidence, toolsUsed },
    });
    console.info({ requestId: req.requestId, service: "workflow", draftId: draft.id });
    res.status(201).json({ ...draft, toolsUsed, aiGenerated: true });
  });
  app.post("/api/staff/reports/:id/ai", async (req, res) => {
    const authorization = req.get("authorization");
    const base = "/internal/ai/reports/" + encodeURIComponent(req.params.id) + "/";
    const post = (operation, body) =>
      callService(workflow, base + operation, {
        authorization,
        body,
      });
    res.json(
      await runTriage(
        provider,
        {
          begin: () => post("begin", {}),
          commit: async (lease, decision, tool, toolsUsed) => {
            if (!tool) return post("complete", { lease, decision, toolsUsed });
            const result = await post("createMaintenanceTicket", {
              lease,
              decision,
              tool,
              toolsUsed,
            });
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
        },
        {
          getWeather: async (schoolId) => {
            const weather = await callService(
              feedback,
              "/api/weather?schoolId=" + encodeURIComponent(schoolId),
              { authorization, forwardedFor: req.ip },
            );
            console.info({
              requestId: req.requestId,
              tool: "getCampusWeather",
              service: "feedback",
              schoolId,
            });
            return weather;
          },
        },
      ),
    );
  });
  return finishHttp(app);
}
