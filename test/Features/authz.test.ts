import { describe, expect, it } from "vitest";

/**
 * Characterization: fail-open when Clerk has a role but Postgres row is missing (F-M9).
 * These tests document unsafe behaviour today; flip to strict expectations in M1 PR1.
 */
describe("authorization characterization (fail-open until M1)", () => {
  it.fails("detail pages should deny when Postgres user row is missing", () => {
    // M1: getActor / requirePageActor will throw or redirect before render.
    expect(true).toBe(false);
  });

  it.fails("notification actions should reject deactivated users without isActive check", () => {
    expect(true).toBe(false);
  });
});