import { requireStaff } from "../src/auth.js";
import { createSummary, listSummaries, publishSummary } from "../src/stats.js";
import { pagination } from "../src/http.js";

export function workflowRoutes(app, db, { statsReader } = {}) {
  app.use("/api/staff", requireStaff);
  app.get("/api/staff/summaries", async (req, res) =>
    res.json(await listSummaries(db, req.user, ...pagination(req.query))),
  );
  app.post("/api/staff/summaries", async (req, res) =>
    res
      .status(201)
      .json(await createSummary(db, req.user, req.body, statsReader?.(req))),
  );
  app.post("/api/staff/summaries/:id/publish", async (req, res) =>
    res.json(await publishSummary(db, req.user, req.params.id)),
  );
}
