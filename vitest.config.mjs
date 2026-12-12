import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["backend/integration/required-cases.spec.mjs"],
    testTimeout: 120000,
    hookTimeout: 180000,
    fileParallelism: false,
  },
});
