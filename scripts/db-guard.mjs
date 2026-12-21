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
  loadDotEnvKeys(root, false);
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

console.error(`Usage: node scripts/db-guard.mjs <show|test|dev> [command...]`);
process.exit(1);