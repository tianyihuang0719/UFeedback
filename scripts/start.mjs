import { startCluster } from "./local-cluster.mjs";
const cluster = await startCluster();
console.log("UFeedback  " + cluster.frontendOrigin + "\nAPI docs   " + cluster.gateway + "/docs");
const shutdown = async () => {
  await cluster.stop();
  process.exit(0);
};
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
