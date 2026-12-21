/**
 * CLI database guard (development + test). Derived from scripts/show-db-host.mjs parsing.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const DEV_DATABASE_NAME = "tms_db";

export function parsePostgresDatabaseUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw guardError("INVALID_URL", "Database URL is not a valid URL");
  }
  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw guardError("INVALID_URL", "Database URL must use postgres or postgresql scheme");
  }
  const database = parsed.pathname.replace(/^\//, "").split("/")[0] ?? "";
  if (!database) {
    throw guardError("INVALID_URL", "Database URL is missing a database name");
  }
  return { hostname: parsed.hostname.toLowerCase(), database };
}

function guardError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function isNeonShapedHost(hostname) {
  return hostname.endsWith(".neon.tech") || hostname.includes(".neon.tech");
}

export function assertTestDatabaseUrl(url) {
  const { hostname, database } = parsePostgresDatabaseUrl(url);
  if (!LOCAL_HOSTS.has(hostname)) {
    if (isNeonShapedHost(hostname)) {
      throw guardError("NON_LOCAL_HOST", `Test database host "${hostname}" is refused`);
    }
    throw guardError("NON_LOCAL_HOST", `Test database host "${hostname}" is not local`);
  }
  if (database === DEV_DATABASE_NAME) {
    throw guardError("DEV_DATABASE", `Test database must not be "${DEV_DATABASE_NAME}"`);
  }
  if (!database.endsWith("_test")) {
    throw guardError("INVALID_TEST_NAME", `Test database name must end with "_test" (got "${database}")`);
  }
}

export function assertLocalDevelopmentDatabaseUrl(url) {
  const { hostname } = parsePostgresDatabaseUrl(url);
  if (!LOCAL_HOSTS.has(hostname)) {
    throw guardError("NON_LOCAL_HOST", `Development database host "${hostname}" must be local`);
  }
}

/** Neon integration DB only (tms-v2 branch). Never production — caller must set MIGRATE_DEPLOY_ACK=tms-v2. */
export function assertTmsV2IntegrationDeployUrl(url) {
  const { hostname } = parsePostgresDatabaseUrl(url);
  if (LOCAL_HOSTS.has(hostname)) {
    throw guardError("INTEGRATION_NOT_LOCAL", "tms-v2 integration deploy must use Neon, not localhost");
  }
  if (!isNeonShapedHost(hostname)) {
    throw guardError("INTEGRATION_NOT_NEON", `Integration deploy host "${hostname}" must be Neon (*.neon.tech)`);
  }
  if (process.env.MIGRATE_DEPLOY_ACK !== "tms-v2") {
    throw guardError(
      "ACK_REQUIRED",
      'Set MIGRATE_DEPLOY_ACK=tms-v2 in the environment to confirm the integration Neon branch target',
    );
  }
}

function readDotEnvValue(root, key) {
  for (const file of [".env", ".env.local"]) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const i = trimmed.indexOf("=");
      if (i === -1) continue;
      const envKey = trimmed.slice(0, i).trim();
      if (envKey !== key) continue;
      let value = trimmed.slice(i + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value;
    }
  }
  return undefined;
}

function loadDotEnvKeys(root, skipDatabaseKeys) {
  for (const file of [".env", ".env.local"]) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) continue;
    const text = fs.readFileSync(full, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const i = trimmed.indexOf("=");
      if (i === -1) continue;
      const key = trimmed.slice(0, i).trim();
      if (skipDatabaseKeys && (key === "DATABASE_URL" || key === "DATABASE_URL_UNPOOLED")) {
        continue;
      }
      let value = trimmed.slice(i + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

function printHostSummary(label, url) {
  try {
    const { hostname, database } = parsePostgresDatabaseUrl(url);
    console.log(`${label} host=${hostname} db=${database}`);
  } catch (e) {
    console.error(`${label}: ${e.message}`);
    process.exit(1);
  }
}

const mode = process.argv[2];
const root = process.cwd();

if (mode === "show") {
  loadDotEnvKeys(root, false);
  if (process.env.DATABASE_URL) printHostSummary("DATABASE_URL", process.env.DATABASE_URL);
  if (process.env.TEST_DATABASE_URL) printHostSummary("TEST_DATABASE_URL", process.env.TEST_DATABASE_URL);
  process.exit(0);
}

if (mode === "test") {
  loadDotEnvKeys(root, false);
  const testUrl = process.env.TEST_DATABASE_URL?.trim();
  if (!testUrl) {
    console.error("TEST_DATABASE_URL is not set");
    process.exit(1);
  }
  try {
    assertTestDatabaseUrl(testUrl);
    printHostSummary("TEST_DATABASE_URL (ok)", testUrl);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  let childArgs = process.argv.slice(3);
  if (childArgs[0] === "--") childArgs = childArgs.slice(1);
  if (childArgs.length === 0) process.exit(0);
  const childEnv = {
    ...process.env,
    DATABASE_URL: testUrl,
    DATABASE_URL_UNPOOLED: testUrl,
  };
  const result = spawnSync(childArgs[0], childArgs.slice(1), {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: childEnv,
    cwd: root,
  });
  process.exit(result.status ?? 1);
}

if (mode === "dev") {
  loadDotEnvKeys(root, true);
  const fileDatabaseUrl = readDotEnvValue(root, "DATABASE_URL");
  if (fileDatabaseUrl) {
    process.env.DATABASE_URL = fileDatabaseUrl;
  }
  const fileUnpooled = readDotEnvValue(root, "DATABASE_URL_UNPOOLED");
  if (fileUnpooled) {
    process.env.DATABASE_URL_UNPOOLED = fileUnpooled;
  } else if (fileDatabaseUrl) {
    process.env.DATABASE_URL_UNPOOLED = fileDatabaseUrl;
  }
  const devUrl = process.env.DATABASE_URL?.trim();
  if (!devUrl) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  try {
    assertLocalDevelopmentDatabaseUrl(devUrl);
    printHostSummary("DATABASE_URL (ok)", devUrl);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  let childArgs = process.argv.slice(3);
  if (childArgs[0] === "--") childArgs = childArgs.slice(1);
  if (childArgs.length === 0) process.exit(0);
  const result = spawnSync(childArgs[0], childArgs.slice(1), {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: process.env,
    cwd: root,
  });
  process.exit(result.status ?? 1);
}

if (mode === "deploy") {
  const target = process.argv[3];
  if (target !== "tms-v2") {
    console.error('Usage: node scripts/db-guard.mjs deploy tms-v2 -- <command...>');
    console.error('Only target "tms-v2" is allowed (Neon integration branch).');
    process.exit(1);
  }
  loadDotEnvKeys(root, false);
  const deployUrl = process.env.DATABASE_URL?.trim();
  if (!deployUrl) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  try {
    assertTmsV2IntegrationDeployUrl(deployUrl);
    printHostSummary("DATABASE_URL (tms-v2 deploy ok)", deployUrl);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  let childArgs = process.argv.slice(4);
  if (childArgs[0] === "--") childArgs = childArgs.slice(1);
  if (childArgs.length === 0) process.exit(0);
  const unpooled = process.env.DATABASE_URL_UNPOOLED?.trim() || deployUrl;
  const result = spawnSync(childArgs[0], childArgs.slice(1), {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      DATABASE_URL: deployUrl,
      DATABASE_URL_UNPOOLED: unpooled,
    },
    cwd: root,
  });
  process.exit(result.status ?? 1);
}

console.error(`Usage: node scripts/db-guard.mjs <show|test|dev|deploy> [args...] [-- command...]`);
process.exit(1);