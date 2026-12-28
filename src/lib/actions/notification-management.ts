"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { getActorForAction } from "@/lib/auth/rbac";
import {
  entityIdSchema,
  notificationFiltersSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput } from "@/lib/parse-action-input";
import type { NotificationStatus, NotificationType } from "@prisma/client";

/**
 * Get notifications for the current user with filters
 */
export async function getNotifications(filters?: {
  status?: NotificationStatus;
  type?: NotificationType;
  page?: number;
  limit?: number;
}) {
  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return {
        success: false,
        error: authResult.error,
        data: [],
        total: 0,
      };
    }
    const userId = authResult.actor.userId;

    const filterParsed = parseActionInput(notificationFiltersSchema, filters ?? {});
    if (!filterParsed.ok) {
      return {
        success: false,
        error: filterParsed.error,
        data: [],
        total: 0,
      };
    }
    const { page, limit, status, type } = filterParsed.data;
    const skip = (page - 1) * limit;

    const where: any = {
      userId,
    };

    if (status) {
      where.status = status;
    }

    if (type) {
      where.type = type;
    }

    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where }),
    ]);

    return {
      success: true,
      data: notifications,
      total,
      page,
      limit,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to fetch notifications", "getNotifications"),
      data: [],
      total: 0,
    };
  }
}

/**
 * Get unread notification count for the current user
 */
export async function getUnreadCount() {
  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return {
        success: false,
        error: authResult.error,
        count: 0,
      };
    }
    const userId = authResult.actor.userId;

    const count = await prisma.notification.count({
      where: {
        userId,
        status: "UNREAD",
      },
    });

    return {
      success: true,
      count,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to fetch unread count", "getUnreadCount"),
      count: 0,
    };
  }
}

/**
 * Mark a notification as read
 */
export async function markAsRead(notificationId: string) {
  const idParsed = parseActionInput(entityIdSchema, notificationId);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  notificationId = idParsed.data;

  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return {
        success: false,
        error: authResult.error,
      };
    }
    const userId = authResult.actor.userId;

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      return {
        success: false,
        error: "Notification not found",
      };
    }

    if (notification.userId !== userId) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    await prisma.notification.update({
      where: { id: notificationId },
      data: {
        status: "READ",
        readAt: new Date(),
      },
    });

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to mark notification as read", "marknotificationasread"),
    };
  }
}

/**
 * Mark all notifications as read for the current user
 */
export async function markAllAsRead() {
  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return {
        success: false,
        error: authResult.error,
      };
    }
    const userId = authResult.actor.userId;

    await prisma.notification.updateMany({
      where: {
        userId,
        status: "UNREAD",
      },
      data: {
        status: "READ",
        readAt: new Date(),
      },
    });

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to mark all notifications as read", "markallnotificationsasread"),
    };
  }
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string) {
  const idParsed = parseActionInput(entityIdSchema, notificationId);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  notificationId = idParsed.data;

  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return {
        success: false,
        error: authResult.error,
      };
    }
    const userId = authResult.actor.userId;

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      return {
        success: false,
        error: "Notification not found",
      };
    }

    if (notification.userId !== userId) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    await prisma.notification.delete({
      where: { id: notificationId },
    });

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to delete notification", "deletenotification"),
    };
  }
}

/**
 * Get a single notification by ID
 */
export async function getNotificationById(notificationId: string) {
  const idParsed = parseActionInput(entityIdSchema, notificationId);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error, data: null };
  }
  notificationId = idParsed.data;

  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return {
        success: false,
        error: authResult.error,
      };
    }
    const userId = authResult.actor.userId;

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      return {
        success: false,
        error: "Notification not found",
      };
    }

    if (notification.userId !== userId) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    return {
      success: true,
      data: notification,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to fetch notification", "fetchnotification"),
    };
  }
}