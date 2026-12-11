import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { startCluster } from "../../scripts/local-cluster.mjs";
import { aiSettings } from "../../scripts/local-config.mjs";
import { openDatabase } from "../src/db.js";
import { createUser } from "../src/auth.js";

async function availablePorts() {
  const held = [],
    ports = {};
  try {
    for (const name of ["gateway", "feedback", "workflow", "ai", "frontend", "postgres"]) {
      const server = createServer();
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      held.push(server);
      ports[name] = server.address().port;
    }
    return ports;
  } finally {
    await Promise.all(held.map((server) => new Promise((resolve) => server.close(resolve))));
  }
}

export async function withFixture(live, check) {
  const directory = await mkdtemp(join(tmpdir(), "ufeedback-phase3-"));
  const ports = await availablePorts();
  let cluster, db, workflowDb;
  try {
    const model = live
      ? await aiSettings()
      : { AI_ENABLED: "1", GROQ_API_KEY: "offline", GROQ_MODEL: "fixture" };
    if (!model.GROQ_API_KEY || model.AI_ENABLED !== "1")
      throw new Error("Configure backend/ai-service/.env to run a live test.");
    cluster = await startCluster({
      directory,
      ports,
      withFrontend: true,
      suppliedDatabase: null,
      aiEnv: model,
      aiEntry: live ? "server.js" : fileURLToPath(new URL("./offline-ai.js", import.meta.url)),
    });
    db = await openDatabase(undefined, { url: cluster.database, migrate: false });
    workflowDb = await openDatabase(undefined, { url: cluster.workflowDatabase, migrate: false });
    const base = cluster.frontendOrigin;
    async function request(
      path,
      { status = 200, token, body, method, headers = {}, origin = base } = {},
    ) {
      const isForm = body instanceof FormData;
      const response = await fetch(origin + path, {
        method: method || (body === undefined ? "GET" : "POST"),
        headers: {
          ...(token ? { authorization: "Bearer " + token } : {}),
          ...(!isForm && body !== undefined ? { "content-type": "application/json" } : {}),
          ...headers,
        },
        body: isForm ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(105000),
      });
      const data = response.headers.get("content-type")?.includes("application/json")
        ? await response.json()
        : await response.arrayBuffer();
      assert.equal(
        response.status,
        status,
        path + " returned " + response.status + (data.error ? " " + data.error.code : ""),
      );
      return data;
    }
    async function login(username, schoolId, department) {
      const password = randomBytes(20).toString("hex");
      await createUser(
        db,
        { username, schoolId, department, displayName: "Synthetic Staff", role: "staff", password },
        { privileged: true },
      );
      return (await request("/api/auth/login", { body: { username, password } })).token;
    }
    await check({ ...cluster, ports, db, workflowDb, request, login });
  } finally {
    try {
      await Promise.all([db?.close(), workflowDb?.close()]);
    } finally {
      try {
        await cluster?.stop();
      } finally {
        await rm(directory, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
      }
    }
  }
}

export const sample = {
  locationId: "UWT-GWP",
  category: "facilities",
  rating: 1,
  anonymous: true,
  description:
    "Synthetic test report: a burst pipe is actively flooding an occupied campus hallway beside electrical outlets. Facilities staff confirmed the leak is ongoing and immediate repair is needed.",
};
