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
import {
  notifyClientsOnTripShipmentMove,
  type ClientShipmentMoveKind,
} from "@/lib/trip-client-notifications";
import { revalidatePath } from "next/cache";
import { revalidateTransportData, syncTripTotalCost } from "@/lib/trip-rules";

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
    if (actor.role !== "driver" || !actor.driverProfileId) {
      return { success: false, error: "Unauthorized" };
    }

    const driverProfile = await prisma.driverProfile.findUnique({
      where: { id: actor.driverProfileId },
      include: {
        user: { select: { isActive: true } },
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
        error: "This driver account is not active, so the trip cannot be updated",
      };
    }

    // Fetch trip with its shipments
    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        shipments: {
          select: {
            id: true,
            status: true,
            pickupDate: true,
            deliveryDate: true,
          },
        },
      },
    });

    if (!trip) {
      return {
        success: false,
        error: "Trip not found",
      };
    }

    // Verify driver owns this trip
    if (trip.driverId !== driverProfile.id) {
      return {
        success: false,
        error: "You can only update your own trips",
      };
    }

    // Validate status transition
    const validTransitions: Record<string, string[]> = {
      PLANNED: ["ONGOING", "CANCELLED"],
      ONGOING: ["COMPLETED", "CANCELLED"],
      COMPLETED: [],
      CANCELLED: [],
    };

    if (!validTransitions[trip.status].includes(status)) {
      return {
        success: false,
        error: `Cannot change status from ${trip.status} to ${status}`,
      };
    }

    let clientShipmentIds: string[] = [];
    let clientShipmentMove: ClientShipmentMoveKind | null = null;

    // Use transaction to update trip and shipments atomically
    await prisma.$transaction(async (tx) => {
      const updateData: any = { status };

      if (status === "COMPLETED" && !trip.dateEnd) {
        updateData.dateEnd = new Date();
      }

      if (status === "COMPLETED" && !trip.actualDuration) {
        const end = updateData.dateEnd ?? trip.dateEnd ?? new Date();
        const duration = Math.round(
          (new Date(end).getTime() - new Date(trip.dateStart).getTime()) / (1000 * 60)
        );
        updateData.actualDuration = Math.max(duration, 0);
      }

      // Update trip status
      await tx.trip.update({
        where: { id: tripId },
        data: updateData,
      });

      // Workflow Automation: Auto-update shipment statuses based on trip status change
      const now = new Date();
      let updatedShipmentsCount = 0;

      if (status === "ONGOING" && trip.status === "PLANNED") {
        // Rule 1: Trip PLANNED → ONGOING: Update ASSIGNED shipments to IN_TRANSIT
        const assignedShipments = trip.shipments.filter(
          (s) => s.status === "ASSIGNED"
        );

        if (assignedShipments.length > 0) {
          // Update status to IN_TRANSIT
          await tx.shipment.updateMany({
            where: {
              id: { in: assignedShipments.map((s) => s.id) },
              status: "ASSIGNED",
            },
            data: {
              status: "IN_TRANSIT",
            },
          });

          // Set pickupDate for shipments that don't have it
          for (const shipment of assignedShipments) {
            if (!shipment.pickupDate) {
              await tx.shipment.update({
                where: { id: shipment.id },
                data: { pickupDate: now },
              });
            }
          }

          updatedShipmentsCount = assignedShipments.length;
          clientShipmentIds = assignedShipments.map((s) => s.id);
          clientShipmentMove = "IN_TRANSIT";
        }
      } else if (status === "COMPLETED" && trip.status === "ONGOING") {
        const deliverableShipments = trip.shipments.filter(
          (s) => s.status === "IN_TRANSIT" || s.status === "ASSIGNED"
        );

        if (deliverableShipments.length > 0) {
          await tx.shipment.updateMany({
            where: {
              id: { in: deliverableShipments.map((s) => s.id) },
              status: { in: ["IN_TRANSIT", "ASSIGNED"] },
            },
            data: {
              status: "DELIVERED",
            },
          });

          for (const shipment of deliverableShipments) {
            if (!shipment.deliveryDate) {
              await tx.shipment.update({
                where: { id: shipment.id },
                data: { deliveryDate: now },
              });
            }
          }

          updatedShipmentsCount = deliverableShipments.length;
          clientShipmentIds = deliverableShipments.map((s) => s.id);
          clientShipmentMove = "DELIVERED";
        }
      } else if (status === "CANCELLED") {
        // Rule 3: Trip → CANCELLED: Cancel all shipments that aren't already DELIVERED or CANCELLED
        const cancellableShipments = trip.shipments.filter(
          (s) => s.status !== "DELIVERED" && s.status !== "CANCELLED"
        );

        if (cancellableShipments.length > 0) {
          await tx.shipment.updateMany({
            where: {
              id: { in: cancellableShipments.map((s) => s.id) },
              status: { notIn: ["DELIVERED", "CANCELLED"] },
            },
            data: {
              status: "CANCELLED",
            },
          });

          updatedShipmentsCount = cancellableShipments.length;
          clientShipmentIds = cancellableShipments.map((s) => s.id);
          clientShipmentMove = "CANCELLED";
        }

        await syncTripTotalCost(tripId, tx);
      }
    });

    // Notify driver and admin about status update
    const updatedTrip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        driver: {
          include: {
            user: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    if (updatedTrip) {
      // Notify driver with action-specific message
      let driverTitle = "Trip Status Updated";
      let driverMessage = `Your trip ${updatedTrip.departure} → ${updatedTrip.destination} is now ${status}`;
      
      if (status === "ONGOING") {
        driverTitle = "Trip Started";
        driverMessage = `You started the trip from ${updatedTrip.departure} to ${updatedTrip.destination}`;
      } else if (status === "COMPLETED") {
        driverTitle = "Trip Completed";
        driverMessage = `You completed the trip from ${updatedTrip.departure} to ${updatedTrip.destination}`;
      } else if (status === "CANCELLED") {
        driverTitle = "Trip Cancelled";
        driverMessage = `You cancelled the trip from ${updatedTrip.departure} to ${updatedTrip.destination}`;
      }

      await createNotification({
        userId: updatedTrip.driver.user.id,
        title: driverTitle,
        message: driverMessage,
        type: "TRIP_UPDATE",
        link: `/list/trips/${tripId}`,
      });

      // Notify all admins
      const admins = await prisma.user.findMany({
        where: { role: "ADMIN", isActive: true },
        select: { id: true },
      });

      for (const admin of admins) {
        await createNotification({
          userId: admin.id,
          title: "Driver Updated Trip Status",
          message: `Driver ${updatedTrip.driver.user.name} updated trip ${updatedTrip.departure} → ${updatedTrip.destination} to ${status}`,
          type: "TRIP_UPDATE",
          link: `/list/trips/${tripId}`,
        });
      }

      if (clientShipmentMove && clientShipmentIds.length > 0) {
        await notifyClientsOnTripShipmentMove({
          tripId,
          shipmentIds: clientShipmentIds,
          kind: clientShipmentMove,
          route: {
            departure: updatedTrip.departure,
            destination: updatedTrip.destination,
          },
        });
      }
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

