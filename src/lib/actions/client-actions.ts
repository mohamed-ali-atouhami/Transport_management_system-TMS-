"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { getActorForAction } from "@/lib/auth/rbac";
import { clientSelfServiceProfileSchema } from "@/lib/FormValidationSchema";
import { parseActionInput } from "@/lib/parse-action-input";
import type { FormActionState } from "@/types/action-result";

/** Client may only update address + contact fields on their own profile (M5 d). */
export async function updateMyClientProfile(
  _currentState: FormActionState,
  formData: unknown,
): Promise<FormActionState> {
  const parsed = parseActionInput(clientSelfServiceProfileSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  const input = parsed.data;

  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return { success: false, error: authResult.error };
    }
    const { actor } = authResult;
    if (actor.role !== "client" || !actor.clientProfileId) {
      return { success: false, error: "Forbidden" };
    }

    const user = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { email: true, username: true, phone: true },
    });
    if (!user) {
      return { success: false, error: "Account not found" };
    }

    const nextEmail =
      input.email === undefined
        ? user.email
        : input.email && input.email.trim() !== ""
          ? input.email.trim()
          : null;

    if (nextEmail === null && !user.username?.trim()) {
      return {
        success: false,
        error:
          "You need an email or a username to sign in. Contact an administrator to change your sign-in email.",
      };
    }

    const nextPhone =
      input.phone === undefined ? user.phone : input.phone?.trim() || null;

    const emailChanged = nextEmail !== user.email;
    if (emailChanged && nextEmail) {
      const clerk = await clerkClient();
      // Clerk SDK types omit legacy emailAddress bulk update; same shape as admin user update.
      const clerkUpdate: { emailAddress: string[] } = {
        emailAddress: [nextEmail],
      };
      await clerk.users.updateUser(actor.userId, clerkUpdate as never);
    }

    await prisma.$transaction([
      prisma.clientProfile.update({
        where: { id: actor.clientProfileId },
        data: { address: input.address.trim() },
      }),
      prisma.user.update({
        where: { id: actor.userId },
        data: {
          phone: nextPhone,
          ...(input.email !== undefined ? { email: nextEmail } : {}),
        },
      }),
    ]);

    revalidatePath("/client");
    revalidatePath("/client/profile");
    revalidatePath(`/list/clients/${actor.clientProfileId}`);

    return { success: true, error: false };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(
        error,
        "Failed to update profile",
        "updatemyclientprofile",
      ),
    };
  }
}