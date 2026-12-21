import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./test/setup-env.ts"],
    include: ["test/Units/**/*.test.ts", "test/Features/**/*.test.ts"],
    // Feature tests share one Postgres DB and one Prisma client per process.
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    maxWorkers: 1,
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 30000,
    exclude: ["**/node_modules/**", "**/dist/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
