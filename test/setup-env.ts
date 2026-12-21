import { applyTestDatabaseFromEnv } from "./helpers/db-guard";
import { loadEnvWithoutDatabaseUrls } from "./setup-env-loader";

loadEnvWithoutDatabaseUrls();
applyTestDatabaseFromEnv();