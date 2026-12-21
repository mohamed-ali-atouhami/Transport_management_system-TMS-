import { afterEach, describe, expect, it } from "vitest";
import {
  DbGuardError,
  assertLocalDevelopmentDatabaseUrl,
  assertTmsV2IntegrationDeployUrl,
  assertTestDatabaseUrl,
  applyTestDatabaseFromEnv,
  parsePostgresDatabaseUrl,
} from "../helpers/db-guard";

const ENV_KEYS = [
  "TEST_DATABASE_URL",
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "MIGRATE_DEPLOY_ACK",
] as const;

function snapshotEnv() {
  return Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]])) as Record<
    (typeof ENV_KEYS)[number],
    string | undefined
  >;
}

function restoreEnv(saved: Record<string, string | undefined>) {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

describe("db-guard (G1)", () => {
  afterEach(() => {
    /* env restored per test */
  });

  it("parses a postgres URL", () => {
    expect(parsePostgresDatabaseUrl("postgresql://u:p@localhost:5432/tms_db_test")).toEqual({
      hostname: "localhost",
      database: "tms_db_test",
    });
  });

  it("refuses missing TEST_DATABASE_URL", () => {
    const saved = snapshotEnv();
    delete process.env.TEST_DATABASE_URL;
    try {
      expect(() => applyTestDatabaseFromEnv()).toThrow(DbGuardError);
      try {
        applyTestDatabaseFromEnv();
      } catch (e) {
        expect((e as DbGuardError).code).toBe("MISSING_TEST_URL");
      }
    } finally {
      restoreEnv(saved);
    }
  });

  it("refuses a non-local host", () => {
    expect(() =>
      assertTestDatabaseUrl("postgresql://u:p@db.example.com:5432/app_test"),
    ).toThrow(DbGuardError);
  });

  it("refuses a Neon-shaped host", () => {
    expect(() =>
      assertTestDatabaseUrl(
        "postgresql://u:p@ep-foo-pooler.c-10.eu-central-1.aws.neon.tech:5432/neondb_test",
      ),
    ).toThrow(DbGuardError);
    try {
      assertTestDatabaseUrl(
        "postgresql://u:p@ep-foo-pooler.c-10.eu-central-1.aws.neon.tech:5432/neondb_test",
      );
    } catch (e) {
      expect((e as DbGuardError).code).toBe("NON_LOCAL_HOST");
    }
  });

  it("refuses localhost with development database tms_db", () => {
    expect(() =>
      assertTestDatabaseUrl("postgresql://u:p@localhost:5432/tms_db"),
    ).toThrow(DbGuardError);
    try {
      assertTestDatabaseUrl("postgresql://u:p@localhost:5432/tms_db");
    } catch (e) {
      expect((e as DbGuardError).code).toBe("DEV_DATABASE");
    }
  });

  it("refuses a local database name that does not end with _test", () => {
    expect(() =>
      assertTestDatabaseUrl("postgresql://u:p@127.0.0.1:5432/tms_db_dev"),
    ).toThrow(DbGuardError);
  });

  it("accepts localhost and 127.0.0.1 with tms_db_test", () => {
    expect(() =>
      assertTestDatabaseUrl("postgresql://u:p@localhost:5432/tms_db_test"),
    ).not.toThrow();
    expect(() =>
      assertTestDatabaseUrl("postgresql://u:p@127.0.0.1:5432/tms_db_test"),
    ).not.toThrow();
  });

  it("overwrites DATABASE_URL from TEST_DATABASE_URL", () => {
    const saved = snapshotEnv();
    process.env.TEST_DATABASE_URL = "postgresql://u:p@localhost:5432/tms_db_test";
    process.env.DATABASE_URL = "postgresql://u:p@ep-prod.neon.tech:5432/prod";
    try {
      applyTestDatabaseFromEnv();
      expect(process.env.DATABASE_URL).toBe(process.env.TEST_DATABASE_URL);
      expect(process.env.DATABASE_URL_UNPOOLED).toBe(process.env.TEST_DATABASE_URL);
    } finally {
      restoreEnv(saved);
    }
  });

  it("refuses invalid URL", () => {
    expect(() => assertTestDatabaseUrl("not-a-url")).toThrow(DbGuardError);
  });

  it("development guard allows local tms_db and refuses Neon", () => {
    expect(() =>
      assertLocalDevelopmentDatabaseUrl("postgresql://u:p@localhost:5432/tms_db"),
    ).not.toThrow();
    expect(() =>
      assertLocalDevelopmentDatabaseUrl("postgresql://u:p@ep-x.neon.tech:5432/tms_db"),
    ).toThrow(DbGuardError);
  });

  it("tms-v2 integration deploy requires Neon host and ACK", () => {
    const saved = snapshotEnv();
    const neonUrl = "postgresql://u:p@ep-x-pooler.eu-central-1.aws.neon.tech:5432/neondb";
    try {
      delete process.env.MIGRATE_DEPLOY_ACK;
      expect(() => assertTmsV2IntegrationDeployUrl(neonUrl)).toThrow(DbGuardError);
      process.env.MIGRATE_DEPLOY_ACK = "tms-v2";
      expect(() => assertTmsV2IntegrationDeployUrl(neonUrl)).not.toThrow();
      expect(() =>
        assertTmsV2IntegrationDeployUrl("postgresql://u:p@localhost:5432/tms_db"),
      ).toThrow(DbGuardError);
    } finally {
      restoreEnv(saved);
    }
  });
});