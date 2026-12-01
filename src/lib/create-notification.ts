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
  } catch (error: any) {
    console.error("Error creating notification:", error);
    return {
      success: false,
      error: error.message || "Failed to create notification",
    };
  }
}
