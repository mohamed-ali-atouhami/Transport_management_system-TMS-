"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { getActorForPasswordChangeAction } from "@/lib/auth/rbac";
import { prisma } from "@/lib/prisma";
import { changePasswordInputSchema } from "@/lib/FormValidationSchema";
import { parseActionInput } from "@/lib/parse-action-input";
import { clientErrorMessage } from "@/lib/safe-action";

/**
 * Replace the signed-in user's password, then clear the forced-change flag.
 * The flag is only cleared after Clerk accepts the current password and stores the new one.
 */
export async function changePassword(currentPassword: string, newPassword: string) {
  const parsed = parseActionInput(changePasswordInputSchema, { currentPassword, newPassword });
  if (!parsed.ok) {
    return { success: false, message: parsed.error };
  }

  try {
    const authResult = await getActorForPasswordChangeAction();
    if (!authResult.ok) {
      return { success: false, message: authResult.error };
    }
    const userId = authResult.actor.userId;

    const current = parsed.data.currentPassword.trim();
    const next = parsed.data.newPassword;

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
  } catch (error: unknown) {
    return {
      success: false,
      message: clientErrorMessage(error, "Failed to update password", "changePassword"),
    };
  }
}
