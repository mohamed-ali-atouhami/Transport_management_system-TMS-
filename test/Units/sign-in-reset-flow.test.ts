import { describe, expect, it } from "vitest";
import { isResetPasswordEmailCodeFactor } from "@/lib/auth/sign-in-reset-flow";

describe("isResetPasswordEmailCodeFactor", () => {
  it("returns true when first factor is reset email code", () => {
    expect(
      isResetPasswordEmailCodeFactor({
        status: "needs_first_factor",
        firstFactorVerification: { strategy: "reset_password_email_code" },
      } as never),
    ).toBe(true);
  });

  it("returns false for password verification", () => {
    expect(
      isResetPasswordEmailCodeFactor({
        status: "needs_first_factor",
        firstFactorVerification: { strategy: "password" },
      } as never),
    ).toBe(false);
  });
});