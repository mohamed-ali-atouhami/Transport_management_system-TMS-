"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { getActorForAction } from "@/lib/rbac";
import {
  reportTripIssueInputSchema,
  tripStatusUpdateInputSchema,
} from "@/lib/FormValidationSchema";
import { issueReportThrottleMessage } from "@/lib/action-throttle";
import { parseActionInput } from "@/lib/parse-action-input";
import type { TripStatus, IssueType, PriorityLevel } from "@prisma/client";
import { createNotification } from "@/lib/create-notification";
import { notifyClientsOnTripShipmentMove } from "@/lib/trip-client-notifications";
import { revalidatePath } from "next/cache";
import { revalidateTransportData } from "@/lib/trip-rules";
import { transitionTrip } from "@/lib/services/trip-transition";

/**
 * Update trip status (driver can only update their own trips)
 */
export async function driverUpdateTripStatus(tripId: string, status: TripStatus) {
  const parsed = parseActionInput(tripStatusUpdateInputSchema, { tripId, status });
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  ({ tripId, status } = parsed.data);

  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return { success: false, error: authResult.error };
    }
    const { actor } = authResult;
    const result = await transitionTrip(actor, tripId, status);
    if (!result.ok) {
      return { success: false, error: result.error };
    }

    let driverTitle = "Trip Status Updated";
    let driverMessage = `Your trip ${result.departure} → ${result.destination} is now ${status}`;

    if (status === "ONGOING") {
      driverTitle = "Trip Started";
      driverMessage = `You started the trip from ${result.departure} to ${result.destination}`;
    } else if (status === "COMPLETED") {
      driverTitle = "Trip Completed";
      driverMessage = `You completed the trip from ${result.departure} to ${result.destination}`;
    }

    await createNotification({
      userId: result.driver.userId,
      title: driverTitle,
      message: driverMessage,
      type: "TRIP_UPDATE",
      link: `/list/trips/${tripId}`,
    });

    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true },
    });

    for (const admin of admins) {
      await createNotification({
        userId: admin.id,
        title: "Driver Updated Trip Status",
        message: `Driver ${result.driver.name} updated trip ${result.departure} → ${result.destination} to ${status}`,
        type: "TRIP_UPDATE",
        link: `/list/trips/${tripId}`,
      });
    }

    if (result.clientShipmentMove && result.clientShipmentIds.length > 0) {
      await notifyClientsOnTripShipmentMove({
        tripId,
        shipmentIds: result.clientShipmentIds,
        kind: result.clientShipmentMove,
        route: {
          departure: result.departure,
          destination: result.destination,
        },
      });
    }

    revalidateTransportData();

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update trip status", "updatetripstatus"),
    };
  }
}

/**
 * Report an issue for a trip
 */
export async function reportTripIssue(
  tripId: string,
  issueType: IssueType,
  description: string,
  severity: PriorityLevel
) {
  const parsed = parseActionInput(reportTripIssueInputSchema, {
    tripId,
    issueType,
    description,
    severity,
  });
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  ({ tripId, issueType, description, severity } = parsed.data);

  try {
    const authResult = await getActorForAction();
    if (!authResult.ok) {
      return { success: false, error: authResult.error };
    }
    const { actor } = authResult;
    if (actor.role !== "driver" || !actor.driverProfileId) {
      return { success: false, error: "Unauthorized" };
    }

    const driverProfile = await prisma.driverProfile.findUnique({
      where: { id: actor.driverProfileId },
      include: {
        user: {
          select: { id: true, name: true, isActive: true },
        },
      },
    });

    if (!driverProfile) {
      return {
        success: false,
        error: "Driver profile not found",
      };
    }

    if (!driverProfile.user.isActive || driverProfile.status !== "ACTIVE") {
      return {
        success: false,
        error: "This driver account is not active, so an issue cannot be reported",
      };
    }

    // Verify driver owns this trip
    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: { driverId: true, status: true },
    });

    if (!trip) {
      return {
        success: false,
        error: "Trip not found",
      };
    }

    if (trip.driverId !== driverProfile.id) {
      return {
        success: false,
        error: "You can only report issues for your own trips",
      };
    }

    if (trip.status !== "PLANNED" && trip.status !== "ONGOING") {
      return {
        success: false,
        error: "Issues can only be reported while the trip is planned or ongoing",
      };
    }

    const throttleMsg = await issueReportThrottleMessage(driverProfile.id);
    if (throttleMsg) {
      return { success: false, error: throttleMsg };
    }

    // Create issue record
    const issue = await prisma.issue.create({
      data: {
        tripId,
        driverId: driverProfile.id,
        type: issueType,
        severity,
        description: description.trim(),
        status: "OPEN",
      },
      include: {
        trip: {
          select: {
            departure: true,
            destination: true,
          },
        },
      },
    });

    // Notify all admins about the issue
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true },
    });

    for (const admin of admins) {
      await createNotification({
        userId: admin.id,
        title: "New Issue Reported",
        message: `Driver ${driverProfile.user.name} reported a ${severity} issue: ${issueType}`,
        type: "SYSTEM",
        link: `/list/issues`,
      });
    }

    revalidatePath("/list/issues");
    revalidatePath("/admin");
    revalidatePath(`/list/trips/${tripId}`);

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to report issue", "reportissue"),
    };
  }
}

