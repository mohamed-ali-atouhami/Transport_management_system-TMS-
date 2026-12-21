import { defineConfig, devices } from "@playwright/test";
import { loadEnvWithoutDatabaseUrls } from "./test/setup-env-loader";

loadEnvWithoutDatabaseUrls();
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

export default defineConfig({
  testDir: "./test/Features",
  testMatch: "**/*.spec.ts",
  timeout: 60000,
  globalSetup: "./test/playwright-global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: testDatabaseUrl
    ? {
        command: "npm run dev",
        url: "http://localhost:3000",
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
        env: {
          ...process.env,
          TEST_DATABASE_URL: testDatabaseUrl,
          DATABASE_URL: testDatabaseUrl,
          DATABASE_URL_UNPOOLED: testDatabaseUrl,
        },
      }
    : undefined,
});
