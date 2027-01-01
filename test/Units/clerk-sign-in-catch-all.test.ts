import { describe, expect, it } from "vitest";
import { isAllowedSignInCatchAllSegments } from "@/lib/auth/clerk-sign-in-catch-all";

describe("isAllowedSignInCatchAllSegments", () => {
  it("allows the home sign-in route", () => {
    expect(isAllowedSignInCatchAllSegments(undefined)).toBe(true);
    expect(isAllowedSignInCatchAllSegments([])).toBe(true);
  });

  it("allows Clerk path and nested /sign-in routes", () => {
    expect(isAllowedSignInCatchAllSegments(["sign-in"])).toBe(true);
    expect(isAllowedSignInCatchAllSegments(["sign-in", "factor-one"])).toBe(true);
    expect(isAllowedSignInCatchAllSegments(["reset-password"])).toBe(true);
    expect(isAllowedSignInCatchAllSegments(["continue"])).toBe(true);
  });

  it("rejects unknown first segments", () => {
    expect(isAllowedSignInCatchAllSegments(["admin"])).toBe(false);
    expect(isAllowedSignInCatchAllSegments(["not-a-real-page"])).toBe(false);
  });
});