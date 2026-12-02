import { requireStaff } from "../src/auth.js";
import {
  addUpdate,
  cancelTicket,
  changeStatus,
  createTicket,
  issueDetail,
  listIssues,
  listStaff,
  patchIssue,
  triageReport,
} from "../src/domain.js";
import { createSummary, listSummaries, publishSummary } from "../src/stats.js";
import { mergeIssues } from "../src/resources.js";
import { pagination } from "../src/http.js";

export function workflowRoutes(app, db) {
  app.use("/api/staff", requireStaff);
  app.get("/api/staff/users", async (req, res) =>
    res.json({
      items: await listStaff(db, req.user),
    }),
  );
  app.get("/api/staff/issues", async (req, res) =>
    res.json(await listIssues(db, req.user, req.query, ...pagination(req.query))),
  );
  app.get("/api/staff/issues/:id", async (req, res) =>
    res.json(await issueDetail(db, req.params.id, req.user)),
  );
  app.patch("/api/staff/issues/:id", async (req, res) =>
    res.json(await patchIssue(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/status", async (req, res) =>
    res.json(await changeStatus(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/updates", async (req, res) =>
    res.status(201).json(await addUpdate(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/reports/:id/triage", async (req, res) =>
    res.json(await triageReport(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/merge", async (req, res) =>
    res.json(await mergeIssues(db, req.params.id, req.body, req.user)),
  );
  app.post("/api/staff/issues/:id/tickets", async (req, res) => {
    const result = await createTicket(db, req.params.id, req.body, req.user);
    res.status(result.created ? 201 : 200).json(result);
  });
  app.post("/api/staff/tickets/:id/cancel", async (req, res) =>
    res.json(await cancelTicket(db, req.params.id, req.body, req.user)),
  );
  app.get("/api/staff/summaries", async (req, res) =>
    res.json(await listSummaries(db, req.user, ...pagination(req.query))),
  );
  app.post("/api/staff/summaries", async (req, res) =>
    res.status(201).json(await createSummary(db, req.user, req.body)),
  );
  app.post("/api/staff/summaries/:id/publish", async (req, res) =>
    res.json(await publishSummary(db, req.user, req.params.id)),
  );
}
