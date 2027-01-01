import { CLERK_SIGN_IN_ROOT_SEGMENTS } from "@/lib/auth/clerk-sign-in-catch-all";

/** Paths served by the optional `[[...sign-in]]` catch-all (Clerk + home sign-in). */
export function isPublicSignInPath(pathname: string): boolean {
  if (pathname === "/") return true;
  if (pathname === "/sign-in" || pathname.startsWith("/sign-in/")) {
    return true;
  }
  const root = pathname.slice(1).split("/")[0];
  return CLERK_SIGN_IN_ROOT_SEGMENTS.has(root);
}