import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

/**
 * Normalized role values - always lowercase
 */
export type UserRole = "admin" | "driver" | "client";

export type AuthErrorCode =
  | "UNAUTHENTICATED"
  | "NO_ACCOUNT"
  | "DEACTIVATED"
  | "ROLE_MISMATCH"
  | "FORBIDDEN"
  | "MUST_CHANGE_PASSWORD";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

export type Actor = {
  userId: string;
  role: UserRole;
  driverProfileId: string | null;
  clientProfileId: string | null;
  mustChangePassword: boolean;
};

function roleFromClaim(sessionClaims: unknown): UserRole | undefined {
  const role = (sessionClaims as { metadata?: { role?: string } } | null)?.metadata?.role;
  return typeof role === "string" ? (role.toLowerCase() as UserRole) : undefined;
}

async function resolveActor(): Promise<Actor> {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    throw new AuthError("UNAUTHENTICATED", "Not signed in");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      isActive: true,
      mustChangePassword: true,
      driverProfile: { select: { id: true } },
      clientProfile: { select: { id: true } },
    },
  });

  if (!user) {
    throw new AuthError("NO_ACCOUNT", "No account record for this signed-in user");
  }

  if (!user.isActive) {
    throw new AuthError("DEACTIVATED", "This account is deactivated");
  }

  const role = user.role.toLowerCase() as UserRole;
  const claimRole = roleFromClaim(sessionClaims);
  if (claimRole && claimRole !== role) {
    throw new AuthError("ROLE_MISMATCH", "Session role does not match account role");
  }

  return {
    userId,
    role,
    driverProfileId: user.driverProfile?.id ?? null,
    clientProfileId: user.clientProfile?.id ?? null,
    mustChangePassword: user.mustChangePassword,
  };
}

export const getActor = cache(async (): Promise<Actor> => {
  const actor = await resolveActor();
  if (actor.mustChangePassword) {
    throw new AuthError(
      "MUST_CHANGE_PASSWORD",
      "Password must be changed before continuing",
    );
  }
  return actor;
});

export function getRoleDashboardPath(role: UserRole): string {
  return `/${role}`;
}

function redirectForAuthError(error: AuthError): never {
  switch (error.code) {
    case "UNAUTHENTICATED":
      redirect("/");
    case "NO_ACCOUNT":
    case "ROLE_MISMATCH":
    case "DEACTIVATED":
      redirect("/account-disabled");
    case "MUST_CHANGE_PASSWORD":
      redirect("/change-password");
    case "FORBIDDEN":
      redirect("/");
    default:
      redirect("/");
  }
}

function requireProfileIdOrRedirect(profileId: string | null): string {
  if (!profileId) {
    redirect("/account-disabled");
  }
  return profileId;
}

/** Driver pages/lists: Actor role already enforced; require profile id or safe redirect. */
export function requireDriverProfileId(actor: Actor): string {
  return requireProfileIdOrRedirect(actor.driverProfileId);
}

/** Client pages/lists: Actor role already enforced; require profile id or safe redirect. */
export function requireClientProfileId(actor: Actor): string {
  return requireProfileIdOrRedirect(actor.clientProfileId);
}

export async function requirePageActor(allowedRoles: UserRole[]): Promise<Actor> {
  let actor: Actor;
  try {
    actor = await getActor();
  } catch (error) {
    if (error instanceof AuthError) {
      redirectForAuthError(error);
    }
    throw error;
  }

  if (!allowedRoles.includes(actor.role)) {
    redirect(getRoleDashboardPath(actor.role));
  }

  return actor;
}

/**
 * Dashboard layout: require a valid Postgres account without role filtering.
 */
export async function requireDashboardActor(): Promise<Actor> {
  try {
    return await getActor();
  } catch (error) {
    if (error instanceof AuthError) {
      redirectForAuthError(error);
    }
    throw error;
  }
}

/**
 * Change-password flow: authenticated, active user; may still have mustChangePassword set.
 */
export async function requirePasswordChangeActor(): Promise<Actor> {
  try {
    return await resolveActor();
  } catch (error) {
    if (error instanceof AuthError) {
      redirectForAuthError(error);
    }
    throw error;
  }
}

/**
 * Get the current user's role from session (Clerk claim only — prefer getActor in new code).
 */
export async function getCurrentUserRole(): Promise<UserRole | undefined> {
  const actor = await getActor().catch((error) => {
    if (error instanceof AuthError) {
      return undefined;
    }
    throw error;
  });
  return actor?.role;
}

export async function redirectIfDeactivated(): Promise<void> {
  await requireDashboardActor();
}

export async function hasRole(requiredRole: UserRole): Promise<boolean> {
  try {
    const actor = await getActor();
    return actor.role === requiredRole;
  } catch {
    return false;
  }
}

export async function hasAnyRole(requiredRoles: UserRole[]): Promise<boolean> {
  try {
    const actor = await getActor();
    return requiredRoles.includes(actor.role);
  } catch {
    return false;
  }
}

/**
 * Require a specific role — Postgres-authoritative via getActor.
 */
export async function requireRole(requiredRole: UserRole): Promise<UserRole> {
  const actor = await getActor();
  if (actor.role !== requiredRole) {
    throw new AuthError(
      "FORBIDDEN",
      "You do not have permission to perform this action",
    );
  }
  return actor.role;
}

/**
 * Require any of the specified roles — Postgres-authoritative via getActor.
 */
export async function requireAnyRole(requiredRoles: UserRole[]): Promise<UserRole> {
  const actor = await getActor();
  if (!requiredRoles.includes(actor.role)) {
    throw new AuthError(
      "FORBIDDEN",
      "You do not have permission to perform this action",
    );
  }
  return actor.role;
}

/** Server actions and API routes: return a generic failure instead of throwing. */
export async function getActorForAction(): Promise<
  { ok: true; actor: Actor } | { ok: false; error: string }
> {
  try {
    const actor = await getActor();
    return { ok: true, actor };
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.code) {
        case "UNAUTHENTICATED":
          return { ok: false, error: "Unauthorized" };
        case "DEACTIVATED":
          return { ok: false, error: "This account is deactivated" };
        case "NO_ACCOUNT":
          return { ok: false, error: "No account record for this user" };
        case "ROLE_MISMATCH":
          return { ok: false, error: "Account role mismatch" };
        case "MUST_CHANGE_PASSWORD":
          return { ok: false, error: "Change your password before continuing" };
        default:
          return { ok: false, error: "Unauthorized" };
      }
    }
    throw error;
  }
}

export async function getActorForPasswordChangeAction(): Promise<
  { ok: true; actor: Actor } | { ok: false; error: string }
> {
  try {
    const actor = await resolveActor();
    return { ok: true, actor };
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.code) {
        case "UNAUTHENTICATED":
          return { ok: false, error: "Unauthorized" };
        case "DEACTIVATED":
          return { ok: false, error: "This account is deactivated" };
        case "NO_ACCOUNT":
          return { ok: false, error: "No account record for this user" };
        case "ROLE_MISMATCH":
          return { ok: false, error: "Account role mismatch" };
        default:
          return { ok: false, error: "Unauthorized" };
      }
    }
    throw error;
  }
}