/** Paths served by the optional `[[...sign-in]]` catch-all (Clerk + home sign-in). */
export function isPublicSignInPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return pathname === "/sign-in" || pathname.startsWith("/sign-in/");
}