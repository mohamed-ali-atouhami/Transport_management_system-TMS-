/**
 * Test and development database guards (F-H3). Never import @/lib/prisma before this runs in test setup.
 */

export class DbGuardError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DbGuardError";
    this.code = code;
  }
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);
const DEV_DATABASE_NAME = "tms_db";

export function parsePostgresDatabaseUrl(url: string): { hostname: string; database: string } {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new DbGuardError("INVALID_URL", "Database URL is not a valid URL");
  }
  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw new DbGuardError("INVALID_URL", "Database URL must use postgres or postgresql scheme");
  }
  const database = parsed.pathname.replace(/^\//, "").split("/")[0] ?? "";
  if (!database) {
    throw new DbGuardError("INVALID_URL", "Database URL is missing a database name");
  }
  return { hostname: parsed.hostname.toLowerCase(), database };
}

function isNeonShapedHost(hostname: string): boolean {
  return hostname.endsWith(".neon.tech") || hostname.includes(".neon.tech");
}

export function assertTestDatabaseUrl(url: string): void {
  const { hostname, database } = parsePostgresDatabaseUrl(url);
  if (!LOCAL_HOSTS.has(hostname)) {
    if (isNeonShapedHost(hostname)) {
      throw new DbGuardError(
        "NON_LOCAL_HOST",
        `Test database host "${hostname}" is not allowed (Neon and remote hosts are refused)`,
      );
    }
    throw new DbGuardError(
      "NON_LOCAL_HOST",
      `Test database host "${hostname}" is not local (use localhost, 127.0.0.1, or ::1)`,
    );
  }
  if (database === DEV_DATABASE_NAME) {
    throw new DbGuardError(
      "DEV_DATABASE",
      `Test database must not be the development database "${DEV_DATABASE_NAME}"`,
    );
  }
  if (!database.endsWith("_test")) {
    throw new DbGuardError(
      "INVALID_TEST_NAME",
      `Test database name must end with "_test" (got "${database}")`,
    );
  }
}

export function assertLocalDevelopmentDatabaseUrl(url: string): void {
  const { hostname } = parsePostgresDatabaseUrl(url);
  if (!LOCAL_HOSTS.has(hostname)) {
    if (isNeonShapedHost(hostname)) {
      throw new DbGuardError(
        "NON_LOCAL_HOST",
        `Development commands refuse Neon host "${hostname}"`,
      );
    }
    throw new DbGuardError(
      "NON_LOCAL_HOST",
      `Development database host "${hostname}" must be local`,
    );
  }
}

/** Neon `tms-v2` integration only — requires MIGRATE_DEPLOY_ACK=tms-v2 (M0b). */
export function assertTmsV2IntegrationDeployUrl(url: string): void {
  const { hostname } = parsePostgresDatabaseUrl(url);
  if (LOCAL_HOSTS.has(hostname)) {
    throw new DbGuardError(
      "INTEGRATION_NOT_LOCAL",
      "tms-v2 integration deploy must use Neon, not localhost",
    );
  }
  if (!isNeonShapedHost(hostname)) {
    throw new DbGuardError(
      "INTEGRATION_NOT_NEON",
      `Integration deploy host "${hostname}" must be Neon (*.neon.tech)`,
    );
  }
  if (process.env.MIGRATE_DEPLOY_ACK !== "tms-v2") {
    throw new DbGuardError(
      "ACK_REQUIRED",
      "Set MIGRATE_DEPLOY_ACK=tms-v2 to confirm the integration Neon branch target",
    );
  }
}

export function applyTestDatabaseFromEnv(): void {
  const testUrl = process.env.TEST_DATABASE_URL?.trim();
  if (!testUrl) {
    throw new DbGuardError("MISSING_TEST_URL", "TEST_DATABASE_URL is required to run tests");
  }
  assertTestDatabaseUrl(testUrl);
  process.env.DATABASE_URL = testUrl;
  process.env.DATABASE_URL_UNPOOLED = testUrl;
}