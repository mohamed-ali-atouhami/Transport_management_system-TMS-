"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { getActor, requireRole } from "@/lib/auth/rbac";
import { AUDIT_ACTION, recordAuditEvent } from "@/lib/audit";
import {
  assignUserRoleInputSchema,
  entityIdSchema,
  inviteUserInputSchema,
  userSchema,
  type UserSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput, parseFormDataId } from "@/lib/parse-action-input";
import { sendTemporaryPasswordEmail } from "@/lib/email";
import { generateOneTimePassword } from "@/lib/auth/temporary-password";
import {
  deleteClerkUserTolerateMissing,
  provisionInputFromClerkApiUser,
  upsertProvisionedUser,
} from "@/lib/services/user-provisioning";
import { clientErrorMessage } from "@/lib/safe-action";
import type { FormActionState, MessageActionResult } from "@/types/action-result";
import type { Prisma } from "@prisma/client";

async function deleteClerkAccountOrReport(
  deleteUser: (userId: string) => Promise<unknown>,
  userId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await deleteClerkUserTolerateMissing(deleteUser, userId);
    return { ok: true };
  } catch (clerkError) {
    console.error("Error deleting user from Clerk:", clerkError);
    return {
      ok: false,
      error: "Could not delete the Clerk account. The database user was not removed.",
    };
  }
}

// ==================== Types ====================

/**
 * Changing a client to another role deletes ClientProfile, and shipments
 * cascade-delete with it. Changing a driver deletes DriverProfile, which
 * fails or orphans trips. Block the change while those records exist.
 */
async function getRoleChangeBlockReason(
  userId: string,
  oldRole: string,
  newRole: string
): Promise<string | null> {
  if (oldRole === newRole) return null;

  if (oldRole === "DRIVER") {
    const profile = await prisma.driverProfile.findUnique({
      where: { userId },
      include: { _count: { select: { trips: true } } },
    });
    if (profile && profile._count.trips > 0) {
      return "Cannot change this role yet. The driver still has trips. Reassign those trips first.";
    }
  }

  if (oldRole === "CLIENT") {
    const profile = await prisma.clientProfile.findUnique({
      where: { userId },
      include: { _count: { select: { shipments: true } } },
    });
    if (profile && profile._count.shipments > 0) {
      return "Cannot change this role yet. The client still has shipments, and removing the client profile would delete them.";
    }
  }

  return null;
}

// ==================== Update User ====================

export async function updateUser(currentState: FormActionState, formData: UserSchema) {
  const parsed = parseActionInput(userSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    const { id: userId, ...updateData } = formData;

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    if (updateData.role && currentUser?.role && updateData.role !== currentUser.role) {
      const blockReason = await getRoleChangeBlockReason(userId, currentUser.role, updateData.role);
      if (blockReason) {
        return { success: false, error: blockReason };
      }
    }

    // The form marks these as required, but the schema left them optional, so the role
    // was saved and the profile was never created. The dashboard then had nobody to load.
    if (updateData.role === "DRIVER" && !updateData.licenseNumber?.trim()) {
      return { success: false, error: "A license number is required for a driver." };
    }
    if (updateData.role === "CLIENT" && (!updateData.companyName?.trim() || !updateData.address?.trim())) {
      return { success: false, error: "A company name and address are required for a client." };
    }

    const clerk = await clerkClient();
    const clerkUpdate: any = {};

    if (updateData.name) {
      const nameParts = updateData.name.split(" ");
      clerkUpdate.firstName = nameParts[0] || updateData.name;
      clerkUpdate.lastName = nameParts.slice(1).join(" ") || "";
    }

    // Only update Clerk email if a valid email is provided (not empty/null)
    if (updateData.email && updateData.email.trim() !== "") {
      clerkUpdate.emailAddress = [updateData.email.trim()];
    }

    if (updateData.username !== undefined) {
      if (updateData.username?.trim() === "") {
        clerkUpdate.username = null;
      } else {
        clerkUpdate.username = updateData.username?.trim();
      }
    }

    if (updateData.username !== undefined && !updateData.username?.trim()) {
      const email = updateData.email?.trim() || "";
      if (!email) {
        return {
          success: false,
          error: "Keep a username or an email. Removing both leaves this user with no way to sign in.",
        };
      }
    }

    if (updateData.role) {
      // updateUser replaces publicMetadata. Sending only the role used to erase
      // requiresPasswordChange and any other keys stored on the account.
      const existingClerkUser = await clerk.users.getUser(userId);
      clerkUpdate.publicMetadata = {
        ...existingClerkUser.publicMetadata,
        role: updateData.role.toLowerCase(),
      };
    }

    if (Object.keys(clerkUpdate).length > 0) {
      await clerk.users.updateUser(userId, clerkUpdate);
    }

    // Get updated username from Clerk if it was updated
    let updatedUsername: string | null = null;
    if (updateData.username !== undefined) {
      try {
        const clerkUser = await clerk.users.getUser(userId);
        updatedUsername = clerkUser.username || null;
      } catch (error) {
        console.error("Error fetching updated username:", error);
      }
    }

    const oldRole = currentUser?.role;
    const newRole = updateData.role;

    // If role is changing, delete the old profile
    if (newRole && oldRole && newRole !== oldRole) {
      // Delete old driver profile if changing FROM driver
      if (oldRole === "DRIVER") {
        await prisma.driverProfile.deleteMany({
          where: { userId },
        });
      }
      // Delete old client profile if changing FROM client
      if (oldRole === "CLIENT") {
        await prisma.clientProfile.deleteMany({
          where: { userId },
        });
      }
    }

    const prismaUpdate: any = {};

    if (updateData.name) prismaUpdate.name = updateData.name;
    // Handle email: if empty string, set to null; if provided, use it
    if (updateData.email !== undefined) {
      prismaUpdate.email = updateData.email && updateData.email.trim() !== "" 
        ? updateData.email.trim() 
        : null;
    }
    if (updateData.phone !== undefined) prismaUpdate.phone = updateData.phone || null;
    if (updateData.role) prismaUpdate.role = updateData.role;
    if (updateData.username !== undefined) prismaUpdate.username = updatedUsername;
    if (updateData.image !== undefined) prismaUpdate.image = updateData.image || null;

    if (Object.keys(prismaUpdate).length > 0) {
      await prisma.user.update({
        where: { id: userId },
        data: prismaUpdate,
      });
    }

    // Create/update new profile based on new role
    if (newRole === "DRIVER" && (updateData.licenseNumber || updateData.experienceYears !== undefined)) {
      const driverProfile = await prisma.driverProfile.findUnique({
        where: { userId },
      });

      if (driverProfile) {
        await prisma.driverProfile.update({
          where: { userId },
          data: {
            ...(updateData.licenseNumber && { licenseNumber: updateData.licenseNumber }),
            ...(updateData.experienceYears !== undefined && { experienceYears: updateData.experienceYears }),
          },
        });
      } else if (updateData.licenseNumber) {
        await prisma.driverProfile.create({
          data: {
            userId,
            licenseNumber: updateData.licenseNumber,
            experienceYears: updateData.experienceYears || 0,
            status: "ACTIVE",
          },
        });
      }
    }

    if (newRole === "CLIENT" && (updateData.companyName || updateData.address)) {
      const clientProfile = await prisma.clientProfile.findUnique({
        where: { userId },
      });

      if (clientProfile) {
        await prisma.clientProfile.update({
          where: { userId },
          data: {
            ...(updateData.companyName && { companyName: updateData.companyName }),
            ...(updateData.address && { address: updateData.address }),
            ...(updateData.vatNumber !== undefined && { vatNumber: updateData.vatNumber || null }),
          },
        });
      } else if (updateData.companyName && updateData.address) {
        await prisma.clientProfile.create({
          data: {
            userId,
            companyName: updateData.companyName,
            address: updateData.address,
            vatNumber: updateData.vatNumber || null,
          },
        });
      }
    }

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update user", "updateUser"),
    };
  }
}

// ==================== Delete User ====================

export async function deleteUser(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    const { userId } = await auth();
    if (userId === id) {
      return { success: false, error: "You cannot delete your own account" };
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        driverProfile: {
          include: { _count: { select: { trips: true } } },
        },
        clientProfile: {
          include: { _count: { select: { shipments: true } } },
        },
      },
    });

    if (!user) {
      return { success: false, error: "User not found" };
    }

    if (user.driverProfile && user.driverProfile._count.trips > 0) {
      return {
        success: false,
        error: "This driver still has trips. Reassign those trips before deleting the user.",
      };
    }

    const shipmentCount = user.clientProfile?._count.shipments ?? 0;
    if (shipmentCount > 0) {
      return {
        success: false,
        error: `This client has ${shipmentCount} shipment${shipmentCount === 1 ? "" : "s"} and cannot be deleted. Deactivate the user instead to block sign-in while keeping their records.`,
      };
    }

    const clerk = await clerkClient();
    const clerkResult = await deleteClerkAccountOrReport(
      (userId) => clerk.users.deleteUser(userId),
      id,
    );
    if (!clerkResult.ok) {
      return { success: false, error: clerkResult.error };
    }

    const actor = await getActor();

    await recordAuditEvent({
      actor,
      entityType: "USER",
      entityId: id,
      action: AUDIT_ACTION.DELETED,
      fromValue: user.role,
      toValue: null,
      detail: { name: user.name },
    });

    await prisma.user.delete({
      where: { id },
    });

    return { success: true };
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === "P2003" || code === "P2014") {
      return {
        success: false,
        error: "This user still has records that must be removed first.",
      };
    }
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to delete user", "deleteUser"),
    };
  }
}

// ==================== Deactivate User ====================

export async function deactivateUser(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    const { userId } = await auth();
    if (userId === id) {
      return { success: false, error: "You cannot deactivate your own account" };
    }

    const actor = await getActor();

    await prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    await recordAuditEvent({
      actor,
      entityType: "USER",
      entityId: id,
      action: AUDIT_ACTION.DEACTIVATED,
      fromValue: "active",
      toValue: "inactive",
    });

    // The database flag alone does not stop Clerk from signing the user in.
    const clerk = await clerkClient();
    await clerk.users.banUser(id);

    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to deactivate user", "deactivateUser"),
    };
  }
}

// ==================== Activate User ====================

export async function activateUser(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    const clerk = await clerkClient();
    try {
      await clerk.users.unbanUser(id);
    } catch (clerkError: any) {
      const message = String(clerkError?.errors?.[0]?.message || clerkError?.message || "");
      // A user who was never banned is already allowed to sign in.
      if (!/not banned|unban/i.test(message)) {
        throw clerkError;
      }
    }

    await prisma.user.update({
      where: { id },
      data: { isActive: true },
    });

    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to activate user", "activateUser"),
    };
  }
}

// ==================== Invite User ====================

type UserRole = "ADMIN" | "DRIVER" | "CLIENT";

type InviteUserInput = {
  name: string;
  email?: string; // Optional - only needed if sending email
  username: string; // Required - used for sign-in
  role: UserRole;
  phone?: string;
  licenseNumber?: string;
  experienceYears?: number;
  companyName?: string;
  address?: string;
  vatNumber?: string;
};

export type InviteUserResult = {
  success: boolean;
  message: string;
  userId?: string;
  /** Shown once in the admin UI when email is not used or could not be sent (never log this). */
  oneTimePassword?: string;
};

export async function inviteUser(input: InviteUserInput): Promise<InviteUserResult> {
  const parsed = parseActionInput(inviteUserInputSchema, input);
  if (!parsed.ok) {
    return { success: false, message: parsed.error };
  }
  input = parsed.data;

  try {
    await requireRole("admin");

    if (input.role === "DRIVER" && !input.licenseNumber?.trim()) {
      return { success: false, message: "A license number is required for a driver." };
    }
    if (input.role === "CLIENT" && (!input.companyName?.trim() || !input.address?.trim())) {
      return { success: false, message: "A company name and address are required for a client." };
    }

    const password = generateOneTimePassword();
    const clerk = await clerkClient();

    // Build user creation data
    const userData: any = {
      username: input.username.trim(),
      firstName: input.name.split(" ")[0] || input.name,
      lastName: input.name.split(" ").slice(1).join(" ") || "",
      password: password,
      publicMetadata: {
        role: input.role.toLowerCase(),
        requiresPasswordChange: true,
      },
      skipPasswordChecks: false,
      skipPasswordRequirement: false,
    };

    // Only add email if provided
    if (input.email && input.email.trim().length > 0) {
      userData.emailAddress = [input.email.trim()];
    }

    const clerkUser = await clerk.users.createUser(userData);
    const prismaRole = input.role as UserRole;

    const actor = await getActor();

    try {
      await prisma.$transaction(async (tx) => {
        await upsertProvisionedUser(
          {
            id: clerkUser.id,
            name: input.name,
            email: input.email?.trim() ? input.email.trim() : null,
            username: clerkUser.username || null,
            phone: input.phone || null,
            role: prismaRole,
            isActive: true,
            mustChangePassword: true,
            driver:
              input.role === "DRIVER" && input.licenseNumber
                ? {
                    licenseNumber: input.licenseNumber,
                    experienceYears: input.experienceYears || 0,
                  }
                : undefined,
            client:
              input.role === "CLIENT" && input.companyName && input.address
                ? {
                    companyName: input.companyName,
                    address: input.address,
                    vatNumber: input.vatNumber || null,
                  }
                : undefined,
          },
          tx,
        );

        await recordAuditEvent(
          {
            actor,
            entityType: "USER",
            entityId: clerkUser.id,
            action: AUDIT_ACTION.CREATED,
            toValue: input.role,
            detail: { invite: true, username: input.username.trim() },
          },
          tx,
        );
      });
    } catch (dbError) {
      await deleteClerkUserTolerateMissing(
        (userId) => clerk.users.deleteUser(userId),
        clerkUser.id,
      );
      throw dbError;
    }

    // Only send email if email is provided
    if (input.email && input.email.trim().length > 0) {
      try {
        await sendTemporaryPasswordEmail(input.email, input.name, password);
      } catch (emailError) {
        console.error("Invite succeeded but the welcome email failed:", emailError);
        return {
          success: true,
          message: `User ${input.name} was created, but the welcome email could not be sent. Copy the one-time password from the dialog; they must change it on first sign-in.`,
          userId: clerkUser.id,
          oneTimePassword: password,
        };
      }
      return {
        success: true,
        message: `User ${input.name} has been invited successfully. They will receive an email with their temporary password.`,
        userId: clerkUser.id,
      };
    }

    return {
      success: true,
      message: `User ${input.name} has been created successfully. Copy the one-time password from the dialog; they must change it on first sign-in.`,
      userId: clerkUser.id,
      oneTimePassword: password,
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: clientErrorMessage(error, "Failed to invite user. Please try again.", "inviteUser"),
    };
  }
}

// ==================== Admin password reset ====================

export type AdminResetPasswordResult = {
  success: boolean;
  message: string;
  oneTimePassword?: string;
};

export async function adminResetUserPassword(targetUserId: string): Promise<AdminResetPasswordResult> {
  const idParsed = parseActionInput(entityIdSchema, targetUserId);
  if (!idParsed.ok) {
    return { success: false, message: idParsed.error };
  }
  targetUserId = idParsed.data;

  try {
    const actor = await getActor();
    if (actor.role !== "admin") {
      return { success: false, message: "Unauthorized: Requires admin role" };
    }
    if (actor.userId === targetUserId) {
      return { success: false, message: "You cannot reset your own password with this action. Use change password instead." };
    }

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, isActive: true, role: true },
    });
    if (!target) {
      return { success: false, message: "User not found" };
    }
    if (!target.isActive) {
      return { success: false, message: "Cannot reset password for a deactivated user" };
    }

    const password = generateOneTimePassword();
    const clerk = await clerkClient();
    const clerkUser = await clerk.users.getUser(targetUserId);
    const role =
      (clerkUser.publicMetadata?.role as string | undefined) ??
      target.role.toLowerCase();

    await clerk.users.updateUser(targetUserId, { password });
    await clerk.users.updateUserMetadata(targetUserId, {
      publicMetadata: {
        ...clerkUser.publicMetadata,
        role,
        requiresPasswordChange: true,
      },
    });

    await prisma.user.update({
      where: { id: targetUserId },
      data: { mustChangePassword: true },
    });

    return {
      success: true,
      message: `Password reset for user. Copy the one-time password from the dialog; they must change it on next sign-in.`,
      oneTimePassword: password,
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: clientErrorMessage(
        error,
        "Failed to reset password. Please try again.",
        "adminResetUserPassword",
      ),
    };
  }
}

// ==================== Assign User Role ====================

type AssignUserRoleInput = {
  identifier: string; // email or username
  role: UserRole;
  licenseNumber?: string;
  experienceYears?: number;
  companyName?: string;
  address?: string;
  vatNumber?: string;
};

export async function assignUserRole(input: AssignUserRoleInput) {
  const parsed = parseActionInput(assignUserRoleInputSchema, input);
  if (!parsed.ok) {
    return { success: false, message: parsed.error };
  }
  input = parsed.data;

  try {
    await requireRole("admin");

    const clerk = await clerkClient();

    const isEmail = input.identifier.includes("@");
    const userList = await clerk.users.getUserList(
      isEmail ? { emailAddress: [input.identifier] } : { username: [input.identifier] }
    );
    const target = userList?.data?.[0];
    if (!target) {
      return { success: false, message: "User not found in Clerk" };
    }

    const normalizedRole = input.role.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { id: target.id } });
    const provisionBase = provisionInputFromClerkApiUser(target);

    const oldRole = existing?.role;

    if (existing && oldRole && input.role !== oldRole) {
      const blockReason = await getRoleChangeBlockReason(target.id, oldRole, input.role);
      if (blockReason) {
        return { success: false, message: blockReason };
      }
    }

    if (input.role === "DRIVER" && !input.licenseNumber?.trim()) {
      return { success: false, message: "A license number is required for a driver." };
    }
    if (input.role === "CLIENT" && (!input.companyName?.trim() || !input.address?.trim())) {
      return { success: false, message: "A company name and address are required for a client." };
    }

    await clerk.users.updateUserMetadata(target.id, {
      publicMetadata: {
        ...target.publicMetadata,
        role: normalizedRole,
      },
    });

    // If role is changing, delete the old profile
    if (existing && oldRole && input.role !== oldRole) {
      // Delete old driver profile if changing FROM driver
      if (oldRole === "DRIVER") {
        await prisma.driverProfile.deleteMany({
          where: { userId: target.id },
        });
      }
      // Delete old client profile if changing FROM client
      if (oldRole === "CLIENT") {
        await prisma.clientProfile.deleteMany({
          where: { userId: target.id },
        });
      }
    }

    await upsertProvisionedUser({
      ...provisionBase,
      role: input.role,
      driver:
        input.role === "DRIVER" && input.licenseNumber
          ? {
              licenseNumber: input.licenseNumber,
              experienceYears: input.experienceYears || 0,
            }
          : undefined,
      client:
        input.role === "CLIENT" && input.companyName && input.address
          ? {
              companyName: input.companyName,
              address: input.address,
              vatNumber: input.vatNumber || null,
            }
          : undefined,
    });

    const actor = await getActor();
    await recordAuditEvent({
      actor,
      entityType: "USER",
      entityId: target.id,
      action: AUDIT_ACTION.ROLE_ASSIGNED,
      fromValue: oldRole ?? null,
      toValue: input.role,
    });

    return {
      success: true,
      message: `Role ${input.role} assigned successfully to user.`,
    };
  } catch (error: unknown) {
    return {
      success: false,
      message: clientErrorMessage(error, "Failed to assign role", "assignUserRole"),
    };
  }
}


