import { describe, expect, it } from "vitest";
import { isPublicSignInPath } from "@/lib/auth/public-sign-in-path";

describe("isPublicSignInPath", () => {
  it("allows home and Clerk sign-in routes", () => {
    expect(isPublicSignInPath("/")).toBe(true);
    expect(isPublicSignInPath("/sign-in")).toBe(true);
    expect(isPublicSignInPath("/sign-in/factor-one")).toBe(true);
    expect(isPublicSignInPath("/reset-password")).toBe(true);
    expect(isPublicSignInPath("/continue")).toBe(true);
  });

  it("rejects unknown paths that used to fall through to the catch-all", () => {
    expect(isPublicSignInPath("/not-a-real-page")).toBe(false);
    expect(isPublicSignInPath("/admin")).toBe(false);
  });
});