import { routeAccessMap } from "@/lib/settings";

export type ProxyAuthState = {
  userId?: string | null;
  role?: string | null;
};

/**
 * Mirrors redirect decisions in src/proxy.ts for unit tests (no Clerk runtime).
 */
export function resolveProxyRedirect(
  pathname: string,
  auth: ProxyAuthState,
): string | null {
  const normalizedRole =
    typeof auth.role === "string" ? auth.role.toLowerCase() : undefined;

  for (const [routePattern, allowedRoles] of Object.entries(routeAccessMap)) {
    if (!matchRoutePattern(routePattern, pathname)) {
      continue;
    }

    if (!auth.userId) {
      return "/";
    }
    if (!normalizedRole) {
      return "/onboarding";
    }
    if (!allowedRoles.includes(normalizedRole)) {
      return `/${normalizedRole}`;
    }
    return null;
  }

  return null;
}

function matchRoutePattern(pattern: string, pathname: string): boolean {
  const prefix = pattern.replace("(.*)", "");
  if (pattern.endsWith("(.*)")) {
    return pathname === prefix || pathname.startsWith(prefix);
  }
  return pathname === pattern;
}