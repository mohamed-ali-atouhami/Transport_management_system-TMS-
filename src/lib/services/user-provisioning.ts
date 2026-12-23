import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type ProvisionUserInput = {
  id: string;
  name: string;
  email: string | null;
  username: string | null;
  phone: string | null;
  role: UserRole;
  isActive?: boolean;
  mustChangePassword?: boolean;
  driver?: {
    licenseNumber: string;
    experienceYears?: number;
  };
  client?: {
    companyName: string;
    address: string;
    vatNumber?: string | null;
  };
};

export function roleFromClerkMetadata(
  metadata: unknown,
  fallback: UserRole = "CLIENT",
): UserRole {
  const role = (metadata as { role?: string } | null)?.role;
  if (typeof role !== "string") return fallback;
  const normalized = role.toUpperCase();
  if (normalized === "ADMIN" || normalized === "DRIVER" || normalized === "CLIENT") {
    return normalized;
  }
  return fallback;
}

export function mustChangePasswordFromClerkMetadata(metadata: unknown): boolean {
  return (metadata as { requiresPasswordChange?: boolean } | null)?.requiresPasswordChange === true;
}

/** Clerk `user.*` webhook payload shape (subset). */
export function provisionInputFromClerkWebhook(userData: {
  id?: string;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  email_addresses?: { email_address: string }[];
  phone_numbers?: { phone_number: string }[];
  public_metadata?: Record<string, unknown>;
}): ProvisionUserInput {
  const userId = userData.id;
  if (!userId) {
    throw new Error("Clerk user payload missing id");
  }

  const email = userData.email_addresses?.[0]?.email_address ?? null;
  const firstName = userData.first_name ?? "";
  const lastName = userData.last_name ?? "";
  const fullName =
    [firstName, lastName].filter(Boolean).join(" ") || userData.username || "User";

  return {
    id: userId,
    name: fullName,
    email,
    username: userData.username ?? null,
    phone: userData.phone_numbers?.[0]?.phone_number ?? null,
    role: roleFromClerkMetadata(userData.public_metadata),
    isActive: true,
    mustChangePassword: mustChangePasswordFromClerkMetadata(userData.public_metadata),
  };
}

/** Clerk Backend API user object (subset). */
export function provisionInputFromClerkApiUser(clerkUser: {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  emailAddresses?: { emailAddress: string }[];
  phoneNumbers?: { phoneNumber: string }[];
  publicMetadata?: Record<string, unknown>;
}): ProvisionUserInput {
  const email = clerkUser.emailAddresses?.[0]?.emailAddress ?? null;
  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    clerkUser.username ||
    "User";

  return {
    id: clerkUser.id,
    name: fullName,
    email,
    username: clerkUser.username ?? null,
    phone: clerkUser.phoneNumbers?.[0]?.phoneNumber ?? null,
    role: roleFromClerkMetadata(clerkUser.publicMetadata),
    isActive: true,
    mustChangePassword: mustChangePasswordFromClerkMetadata(clerkUser.publicMetadata),
  };
}

export async function upsertProvisionedUser(
  input: ProvisionUserInput,
  db: DbClient = prisma,
): Promise<{ created: boolean }> {
  const existing = await db.user.findUnique({
    where: { id: input.id },
    select: { id: true },
  });

  const shared = {
    name: input.name,
    email: input.email,
    username: input.username,
    phone: input.phone,
    role: input.role,
    isActive: input.isActive ?? true,
  };

  await db.user.upsert({
    where: { id: input.id },
    create: {
      id: input.id,
      ...shared,
      password: "clerk_managed",
      mustChangePassword: input.mustChangePassword ?? false,
    },
    update: {
      ...shared,
      ...(input.mustChangePassword !== undefined
        ? { mustChangePassword: input.mustChangePassword }
        : {}),
    },
  });

  if (input.driver) {
    await db.driverProfile.upsert({
      where: { userId: input.id },
      create: {
        userId: input.id,
        licenseNumber: input.driver.licenseNumber,
        experienceYears: input.driver.experienceYears ?? 0,
        status: "ACTIVE",
      },
      update: {
        licenseNumber: input.driver.licenseNumber,
        experienceYears: input.driver.experienceYears ?? 0,
      },
    });
  }

  if (input.client) {
    await db.clientProfile.upsert({
      where: { userId: input.id },
      create: {
        userId: input.id,
        companyName: input.client.companyName,
        address: input.client.address,
        vatNumber: input.client.vatNumber ?? null,
      },
      update: {
        companyName: input.client.companyName,
        address: input.client.address,
        vatNumber: input.client.vatNumber ?? null,
      },
    });
  }

  return { created: !existing };
}

export async function deactivateProvisionedUser(userId: string): Promise<boolean> {
  const result = await prisma.user.updateMany({
    where: { id: userId },
    data: { isActive: false },
  });
  return result.count > 0;
}

export async function syncUserRoleFromClerk(
  userId: string,
  metadata: unknown,
): Promise<void> {
  const role = roleFromClerkMetadata(metadata, "CLIENT");
  await prisma.user.updateMany({
    where: { id: userId },
    data: { role },
  });
}

function clerkNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const status = (error as { status?: number }).status;
  const code = (error as { errors?: { code?: string }[] }).errors?.[0]?.code;
  return status === 404 || code === "resource_not_found";
}

/** Invite compensation: remove Clerk user after a failed Postgres write. */
export async function deleteClerkUserTolerateMissing(
  deleteUser: (userId: string) => Promise<unknown>,
  userId: string,
): Promise<void> {
  try {
    await deleteUser(userId);
  } catch (error) {
    if (!clerkNotFoundError(error)) {
      throw error;
    }
  }
}