import { fork, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import EmbeddedPostgres from "embedded-postgres";
import { ports as defaultPorts } from "../backend/src/services.js";
import {
  localDirectory,
  localSecrets,
  aiSettings,
  localDatabaseURL,
  prepareDatabases,
} from "./local-config.mjs";
import { root, requireNode24 } from "./run.mjs";

function checkPort(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", () => reject(new Error("Local port " + port + " is already in use.")));
    probe.listen(port, "127.0.0.1", () => probe.close(resolve));
  });
}

export async function startCluster({
  directory = localDirectory,
  ports = { ...defaultPorts, frontend: 5173, postgres: 55432 },
  suppliedDatabase = process.env.PHASE3_DATABASE_URL,
  aiEnv,
  aiEntry,
  withFrontend = true,
} = {}) {
  requireNode24();
  const configured = aiEnv === undefined && aiEntry === undefined;
  const settings = configured ? await aiSettings() : null;
  const aiMode = settings?.AI_MODE || "groq";
  if (!["groq", "mock"].includes(aiMode))
    throw new Error("AI_MODE must be either groq or mock.");
  const mockMode = configured && aiMode === "mock";
  const secrets = await localSecrets(directory);
  const model =
    aiEnv ??
    (mockMode
      ? {
          AI_ENABLED: "1",
          GROQ_API_KEY: "offline-fixture",
          GROQ_MODEL: "openai/gpt-oss-120b",
        }
      : settings);
  const selectedAiEntry =
    aiEntry ??
    (mockMode
      ? join(root, "backend", "integration", "offline-ai.js")
      : "server.js");
  const database = localDatabaseURL(secrets, ports.postgres, suppliedDatabase);
  const required = [
    "gateway",
    "feedback",
    "workflow",
    "ai",
    ...(withFrontend ? ["frontend"] : []),
    ...(suppliedDatabase ? [] : ["postgres"]),
  ];
  for (const name of required) await checkPort(ports[name]);
  const children = new Map();
  let postgres, stopping;
  const baseEnv = { ...process.env };
  for (const key of Object.keys(baseEnv)) {
    if (
      /^(GROQ_|OPENAI_|SUPABASE_|AI_|DATABASE_URL$|PHASE3_DATABASE_URL$|PHASE3_WORKFLOW_DATABASE_URL$|BOOTSTRAP_PASSWORD$)|_SERVICE_KEY$/.test(
        key,
      )
    )
      delete baseEnv[key];
  }
  const targets = {};
  for (const name of ["feedback", "workflow", "ai"]) {
    targets[name] = {
      [name.toUpperCase() + "_SERVICE_KEY"]: secrets[name],
      [name.toUpperCase() + "_SERVICE_URL"]: "http://127.0.0.1:" + ports[name],
    };
  }
  function launch(name, folder, entry, env) {
    const child = fork(entry, [], {
      cwd: join(root, "backend", folder),
      execArgv: [],
      stdio: ["ignore", "inherit", "inherit", "ipc"],
      windowsHide: true,
      env: { ...baseEnv, HOST: "127.0.0.1", PORT: String(ports[name]), ...env },
    });
    children.set(name, child);
    child.once("exit", () => {
      if (!stopping) console.info(name + " stopped; other services remain available.");
    });
  }
  async function stop() {
    if (!stopping)
      stopping = (async () => {
        await Promise.all(
          [...children.values()].map(async (child) => {
            if (child.exitCode !== null || child.signalCode !== null) return;
            const exited = once(child, "exit").catch(() => {});
            if (child.connected) child.send("shutdown", () => {});
            else child.kill();
            const timeout = setTimeout(() => child.kill(), 5500);
            try {
              await exited;
            } finally {
              clearTimeout(timeout);
            }
          }),
        );
        if (postgres) await postgres.stop();
      })();
    return stopping;
  }

  try {
    if (!suppliedDatabase) {
      const dbDir = join(directory, "postgres");
      const instance = new EmbeddedPostgres({
        databaseDir: dbDir,
        port: ports.postgres,
        user: "ufeedback",
        password: secrets.postgres,
        authMethod: "scram-sha-256",
        persistent: true,
        autoRehydrateSymlinks: true,
        initdbFlags: ["--encoding=UTF8", "--locale=C"],
        postgresFlags: ["-h", "127.0.0.1"],
        onLog() {},
        onError(message) {
          console.error(String(message));
        },
      });
      if (!existsSync(join(dbDir, "PG_VERSION"))) await instance.initialise();
      await instance.start();
      postgres = instance;
    }
    const databases = await prepareDatabases(database);
    const allTargets = { ...targets.feedback, ...targets.workflow, ...targets.ai };
    const frontendOrigin = "http://127.0.0.1:" + ports.frontend;
    launch("feedback", "feedback-service", "server.js", {
      ...targets.feedback,
      ...targets.workflow,
      DATABASE_URL: databases.feedback,
      UPLOAD_DIR: join(directory, "photos"),
      PUBLIC_APP_URL: frontendOrigin,
      AI_AVAILABLE: model.AI_ENABLED === "1" && model.GROQ_API_KEY && model.GROQ_MODEL ? "1" : "0",
    });
    launch("workflow", "workflow-service", "server.js", {
      ...targets.workflow,
      ...targets.feedback,
      DATABASE_URL: databases.workflow,
      AI_DAILY_TASK_LIMIT: process.env.AI_DAILY_TASK_LIMIT || "50",
    });
    launch("ai", "ai-service", selectedAiEntry, { ...model, ...allTargets });
    launch("gateway", "api-gateway", "server.js", {
      ...allTargets,
      CORS_ORIGINS: [
        frontendOrigin,
        frontendOrigin.replace("127.0.0.1", "localhost"),
        "http://127.0.0.1:" + ports.gateway,
        "http://localhost:" + ports.gateway,
      ].join(","),
    });
    if (withFrontend) {
      const child = spawn(
        process.execPath,
        ["node_modules/vite/bin/vite.js", "--port", String(ports.frontend)],
        {
          cwd: join(root, "frontend"),
          stdio: "inherit",
          windowsHide: true,
          env: {
            ...baseEnv,
            API_PROXY_TARGET: "http://127.0.0.1:" + ports.gateway,
            VITE_API_BASE_URL: "/api",
          },
        },
      );
      children.set("frontend", child);
    }
    const gateway = "http://127.0.0.1:" + ports.gateway;
    for (let attempt = 0; attempt < 100; attempt++) {
      for (const [name, child] of children) {
        if (child.exitCode !== null || child.signalCode !== null)
          throw new Error(name + " exited before startup completed.");
      }
      try {
        if (
          (await fetch(gateway + "/health", { signal: AbortSignal.timeout(2000) })).ok &&
          (!withFrontend || (await fetch(frontendOrigin, { signal: AbortSignal.timeout(2000) })).ok)
        )
          return {
            gateway,
            frontendOrigin,
            database,
            workflowDatabase: databases.workflow,
            children,
            secrets,
            stop,
          };
      } catch {
        /* Services are still starting. */
      }
      await delay(120);
    }
    throw new Error("The local services did not become ready.");
  } catch (error) {
    await stop();
    throw error;
  }
}
