"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { getActorForPasswordChangeAction } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

/**
 * Replace the signed-in user's password, then clear the forced-change flag.
 * The flag is only cleared after Clerk accepts the current password and stores the new one.
 */
export async function changePassword(currentPassword: string, newPassword: string) {
  try {
    const authResult = await getActorForPasswordChangeAction();
    if (!authResult.ok) {
      return { success: false, message: authResult.error };
    }
    const userId = authResult.actor.userId;

    const current = currentPassword?.trim() ?? "";
    const next = newPassword ?? "";

    if (!current || !next) {
      return { success: false, message: "Current password and new password are required" };
    }

    if (next.length < 8) {
      return { success: false, message: "New password must be at least 8 characters" };
    }

    if (next === current) {
      return { success: false, message: "New password must be different from the current password" };
    }

    const clerk = await clerkClient();

    try {
      await clerk.users.verifyPassword({ userId, password: current });
    } catch {
      return { success: false, message: "Current password is incorrect" };
    }

    await clerk.users.updateUser(userId, { password: next });

    const user = await clerk.users.getUser(userId);
    await clerk.users.updateUserMetadata(userId, {
      publicMetadata: {
        ...user.publicMetadata,
        requiresPasswordChange: false,
      },
    });

    await prisma.user.update({
      where: { id: userId },
      data: { mustChangePassword: false },
    });

    return {
      success: true,
      message: "Password updated",
    };
  } catch (error: any) {
    console.error("Error changing password:", error);
    const details = error?.errors?.[0];
    return {
      success: false,
      message: details?.longMessage || details?.message || "Failed to update password",
    };
  }
}
