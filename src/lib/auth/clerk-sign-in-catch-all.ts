/**
 * First URL segment(s) under the `[[...sign-in]]` catch-all that Clerk Elements uses
 * when `SignIn.Root` is mounted at `/` (not only `/sign-in/...`).
 * @see https://clerk.com/docs/guides/customizing-clerk/elements/guides/sign-in
 */
export const CLERK_SIGN_IN_ROOT_SEGMENTS = new Set([
  "sign-in",
  "continue",
  "reset-password",
  "factor-one",
  "factor-two",
  "sso-callback",
]);

/** True when this catch-all route should render the sign-in page (not app 404). */
export function isAllowedSignInCatchAllSegments(segments: string[] | undefined): boolean {
  if (!segments || segments.length === 0) {
    return true;
  }
  return CLERK_SIGN_IN_ROOT_SEGMENTS.has(segments[0]);
}