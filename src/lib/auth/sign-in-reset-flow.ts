import type { SignInResource } from "@clerk/types";

export function isResetPasswordEmailCodeFactor(signIn: SignInResource | null | undefined): boolean {
  if (!signIn || signIn.status !== "needs_first_factor") {
    return false;
  }
  const strategy =
    signIn.firstFactorVerification?.strategy ?? signIn.supportedFirstFactors?.[0]?.strategy;
  return strategy === "reset_password_email_code";
}

export function resetPasswordEmailAddressId(signIn: SignInResource): string | null {
  const factor = signIn.supportedFirstFactors?.find(
    (entry) => entry.strategy === "reset_password_email_code",
  );
  if (!factor || !("emailAddressId" in factor)) {
    return null;
  }
  return factor.emailAddressId;
}