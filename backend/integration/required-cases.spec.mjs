import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import request from "supertest";
import { sample, startTestCluster } from "./fixture.js";

let cluster, gateway, student, staff, report;
const bearer = (token) => ({ authorization: "Bearer " + token });

beforeAll(async () => {
  cluster = await startTestCluster({ withFrontend: false });
  gateway = request(cluster.gateway);
  student = await cluster.login("required.student", "uw-tacoma", undefined, "student");
  staff = await cluster.login("required.staff", "uw-tacoma", "facilities");
}, 180000);

afterAll(async () => {
  await cluster?.stop();
}, 60000);

describe("Phase III required cases through the API gateway (AI_MODE=mock)", () => {
  test("1. POST /api/reports creates a report (201)", async () => {
    const response = await gateway
      .post("/api/reports")
      .set(bearer(student))
      .send({ ...sample, anonymous: false })
      .expect(201);
    expect(response.body.report).toMatchObject({ category: "facilities", rating: 1 });
    report = response.body.report;
  });

  test("2. GET /api/reports/:id reads it back (200)", async () => {
    const response = await gateway.get("/api/reports/" + report.id).set(bearer(student)).expect(200);
    expect(response.body.report.id).toBe(report.id);
  });

  test("3. PATCH /api/reports/:id updates it (200)", async () => {
    const response = await gateway
      .patch("/api/reports/" + report.id)
      .set(bearer(student))
      .send({ rating: 4 })
      .expect(200);
    expect(response.body.report.rating).toBe(4);
  });

  test("4. invalid input is rejected with 400 and the standard error shape", async () => {
    const response = await gateway
      .post("/api/reports")
      .send({ ...sample, rating: 9 })
      .expect(400);
    expect(response.body.error).toMatchObject({ code: expect.any(String), message: expect.any(String) });
  });

  test("5. calling a service directly without x-api-key returns 401", async () => {
    const response = await request("http://127.0.0.1:" + cluster.ports.feedback)
      .get("/api/schools")
      .expect(401);
    expect(response.body.error.code).toBe("INVALID_SERVICE_KEY");
  });

  test("6. an unknown report returns 404", async () => {
    const response = await gateway.get("/api/reports/" + randomUUID()).set(bearer(student)).expect(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("7. the AI endpoint in mock mode returns structured output with a tools-used trace (200)", async () => {
    const response = await gateway
      .post("/api/staff/reports/" + report.id + "/ai")
      .set(bearer(staff))
      .send({})
      .expect(200);
    expect(response.body.aiGenerated).toBe(true);
    expect(response.body.decision).toMatchObject({
      category: expect.any(String),
      urgency: expect.any(String),
      reason: expect.any(String),
      needsReview: expect.any(Boolean),
    });
    expect(response.body.toolsUsed.map((item) => item.tool)).toContain("createMaintenanceTicket");
    for (const item of response.body.toolsUsed) expect(item.service).toMatch(/^(feedback|workflow)$/);
  });

  test("8. DELETE /api/reports/:id archives it (200)", async () => {
    const response = await gateway.delete("/api/reports/" + report.id).set(bearer(student)).expect(200);
    expect(response.body.report.archivedAt).toBeTruthy();
    const mine = await gateway.get("/api/my/reports").set(bearer(student)).expect(200);
    expect(mine.body.items.map((item) => item.id)).not.toContain(report.id);
    await gateway.get("/api/reports/" + report.id).set(bearer(student)).expect(404);
  });

  test("9. a stopped service returns 502 and /api/health reports it down (503)", async () => {
    const workflow = cluster.children.get("workflow");
    const stopped = once(workflow, "exit");
    workflow.send("shutdown");
    await stopped;
    const down = await gateway.get("/api/staff/summaries").set(bearer(staff)).expect(502);
    expect(down.body.error.code).toBe("BAD_GATEWAY");
    const health = await gateway.get("/api/health").expect(503);
    expect(health.body.services.find((item) => item.service === "workflow").status).toBe("unavailable");
    await gateway.get("/api/staff/issues").set(bearer(staff)).expect(200);
  });
});
