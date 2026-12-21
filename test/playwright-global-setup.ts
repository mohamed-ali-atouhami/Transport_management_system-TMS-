import { loadEnvWithoutDatabaseUrls } from "./setup-env-loader";
import { applyTestDatabaseFromEnv } from "./helpers/db-guard";

export default async function globalSetup() {
  loadEnvWithoutDatabaseUrls();
  applyTestDatabaseFromEnv();
}