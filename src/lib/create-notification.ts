import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@prisma/client";

/**
 * Writes a notification from server code.
 * This stays out of a "use server" file so a browser cannot call it
 * and attach a message to someone else's account.
 */
export async function createNotification(data: {
  userId: string;
  title: string;
  message: string;
  type?: NotificationType;
  link?: string;
}) {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId: data.userId,
        title: data.title,
        message: data.message,
        type: data.type || "GENERAL",
        link: data.link || null,
        status: "UNREAD",
      },
    });

    return {
      success: true,
      data: notification,
    };
  } catch (error: unknown) {
    console.error("Error creating notification:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create notification",
    };
  }
}

/** Fan-out the same in-app notification to every active admin. */
export async function notifyAdmins(payload: {
  title: string;
  message: string;
  type?: NotificationType;
  link?: string;
}) {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", isActive: true },
    select: { id: true },
  });

  await Promise.all(
    admins.map((admin) =>
      createNotification({
        userId: admin.id,
        title: payload.title,
        message: payload.message,
        type: payload.type,
        link: payload.link,
      }),
    ),
  );
}
