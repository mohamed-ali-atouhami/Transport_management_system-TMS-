"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { auth } from "@clerk/nextjs/server";
import { requireRole } from "@/lib/auth/rbac";
import {
  entityIdSchema,
  issueListFiltersSchema,
  issueStatusUpdateInputSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput } from "@/lib/parse-action-input";
import type { IssueStatus } from "@prisma/client";
import { createNotification } from "@/lib/create-notification";
import { issueStatusTransitionError } from "@/lib/domain/issue-rules";
import { revalidatePath } from "next/cache";

/**
 * Get all issues (admin only)
 */
export async function getAllIssues(filters?: {
  status?: IssueStatus;
  severity?: string;
  type?: string;
  search?: string;
}) {
  const filterParsed = parseActionInput(issueListFiltersSchema, filters ?? {});
  if (!filterParsed.ok) {
    return {
      success: false,
      error: filterParsed.error,
      data: [],
    };
  }
  const { status, severity, type, search } = filterParsed.data;

  try {
    await requireRole("admin");

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (severity) {
      where.severity = severity;
    }

    if (type) {
      where.type = type;
    }

    if (search) {
      where.OR = [
        { description: { contains: search, mode: "insensitive" } },
        {
          trip: {
            OR: [
              { departure: { contains: search, mode: "insensitive" } },
              { destination: { contains: search, mode: "insensitive" } },
            ],
          },
        },
        {
          driver: {
            user: {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
    }

    const issues = await prisma.issue.findMany({
      where,
      include: {
        trip: {
          select: {
            id: true,
            departure: true,
            destination: true,
            status: true,
            dateStart: true,
          },
        },
        driver: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return {
      success: true,
      data: issues,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to fetch issues", "getIssues"),
      data: [],
    };
  }
}

/**
 * Update issue status (admin only)
 */
export async function updateIssueStatus(issueId: string, status: IssueStatus, resolution?: string) {
  const parsed = parseActionInput(issueStatusUpdateInputSchema, { issueId, status, resolution });
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  ({ issueId, status, resolution } = parsed.data);

  try {
    await requireRole("admin");

    const issue = await prisma.issue.findUnique({
      where: { id: issueId },
      include: {
        driver: {
          include: {
            user: {
              select: { id: true },
            },
          },
        },
        trip: {
          select: { id: true },
        },
      },
    });

    if (!issue) {
      return { success: false, error: "Issue not found" };
    }

    const transitionError = issueStatusTransitionError(issue.status, status);
    if (transitionError) {
      return { success: false, error: transitionError };
    }

    const updateData: any = {
      status,
    };

    if (status === "RESOLVED" || status === "CLOSED") {
      updateData.resolvedAt = new Date();
      if (resolution) {
        updateData.resolution = resolution;
      }
    } else {
      updateData.resolvedAt = null;
      updateData.resolution = null;
    }

    await prisma.issue.update({
      where: { id: issueId },
      data: updateData,
    });

    // Notify driver if issue is resolved
    if (issue && (status === "RESOLVED" || status === "CLOSED")) {
      await createNotification({
        userId: issue.driver.user.id,
        title: status === "CLOSED" ? "Issue Closed" : "Issue Resolved",
        message: status === "CLOSED" ? "Your reported issue has been closed" : "Your reported issue has been resolved",
        type: "SYSTEM",
        link: `/list/trips/${issue.trip.id}`,
      });
    }

    revalidatePath("/list/issues");
    revalidatePath("/admin");

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update issue status", "updateissuestatus"),
    };
  }
}

/**
 * Get issue by ID
 */
export async function getIssueById(issueId: string) {
  const idParsed = parseActionInput(entityIdSchema, issueId);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error, data: null };
  }
  issueId = idParsed.data;

  try {
    const { userId } = await auth();
    if (!userId) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    const issue = await prisma.issue.findUnique({
      where: { id: issueId },
      include: {
        trip: {
          select: {
            id: true,
            departure: true,
            destination: true,
            status: true,
            dateStart: true,
            dateEnd: true,
          },
        },
        driver: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
      },
    });

    if (!issue) {
      return {
        success: false,
        error: "Issue not found",
      };
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    const isOwner = issue.driver.user.id === userId;
    if (currentUser?.role !== "ADMIN" && !isOwner) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    return {
      success: true,
      data: issue,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to fetch issue", "fetchissue"),
    };
  }
}

