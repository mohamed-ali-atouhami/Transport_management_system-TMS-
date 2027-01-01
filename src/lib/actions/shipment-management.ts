"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { getActor, requireRole } from "@/lib/auth/rbac";
import { AUDIT_ACTION, recordAuditEvent } from "@/lib/audit";
import {
  assignShipmentToTripInputSchema,
  clientShipmentRequestSchema,
  shipmentSchema,
  shipmentStatusUpdateInputSchema,
  updateShipmentInputSchema,
  type ClientShipmentRequestSchema,
  type ShipmentSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput, parseFormDataId } from "@/lib/parse-action-input";
import { shipmentRequestThrottleMessage } from "@/lib/action-throttle";
import { auth } from "@clerk/nextjs/server";
import { createNotification, notifyAdmins } from "@/lib/create-notification";
import {
  buildShipmentStatusChangeCopy,
  notifyClientShipmentUpdate,
} from "@/lib/domain/shipment-client-notifications";
import { assignPendingShipmentToTrip } from "@/lib/services/shipment-assignment";
import { revalidateTransportData, syncTripTotalCost } from "@/lib/domain/trip-rules";
import {
  canTransitionShipmentStatus,
  resolveShipmentStatus,
  statusForNewShipment,
} from "@/lib/domain/shipment-status";
import { allocateUniqueTrackingNumber } from "@/lib/domain/tracking-number";
import type { FormActionState } from "@/types/action-result";
import type { Prisma } from "@prisma/client";

// ==================== Types ====================

type ShipmentStatus = "PENDING" | "ASSIGNED" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED";

// ==================== Create Shipment ====================

export async function createShipment(currentState: FormActionState, formData: ShipmentSchema) {
  const parsed = parseActionInput(shipmentSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    // Validate client exists
    const client = await prisma.clientProfile.findUnique({
      where: { id: formData.clientId },
      include: { user: true },
    });

    if (!client) {
      return {
        success: false,
        error: "Client not found",
      };
    }

    // Check if tracking number already exists
    const existing = await prisma.shipment.findUnique({
      where: { trackingNumber: formData.trackingNumber },
    });

    if (existing) {
      return {
        success: false,
        error: "A shipment with this tracking number already exists",
      };
    }

    // The trip decides the starting status. The form status is not trusted,
    // because it lists every status and would let a new shipment be created as delivered.
    let tripStatus: string | null = null;
    if (formData.tripId) {
      const trip = await prisma.trip.findUnique({
        where: { id: formData.tripId },
      });

      if (!trip) {
        return {
          success: false,
          error: "Trip not found",
        };
      }
      tripStatus = trip.status;
    }

    const initialStatus = statusForNewShipment(tripStatus);
    if (initialStatus.error) {
      return {
        success: false,
        error: initialStatus.error,
      };
    }

    const actor = await getActor();

    const shipment = await prisma.shipment.create({
      data: {
        clientId: formData.clientId,
        tripId: formData.tripId || null,
        trackingNumber: formData.trackingNumber,
        description: formData.description,
        weight: formData.weight || null,
        volume: formData.volume || null,
        price: formData.price,
        pickupAddress: formData.pickupAddress,
        deliveryAddress: formData.deliveryAddress,
        priority: formData.priority || "NORMAL",
        status: initialStatus.status,
        pickupDate:
          initialStatus.status === "IN_TRANSIT"
            ? formData.pickupDate || new Date()
            : formData.pickupDate || null,
        deliveryDate: formData.deliveryDate || null,
      },
    });

    await recordAuditEvent({
      actor,
      entityType: "SHIPMENT",
      entityId: shipment.id,
      action: AUDIT_ACTION.CREATED,
      fromValue: null,
      toValue: initialStatus.status,
      detail: { trackingNumber: shipment.trackingNumber },
    });

    if (shipment.tripId) {
      await syncTripTotalCost(shipment.tripId);
    }

    // Notify client about shipment creation
    await createNotification({
      userId: client.user.id,
      title: "Shipment Request Received",
      message: `Your shipment request ${shipment.trackingNumber} has been received`,
      type: "SHIPMENT",
      link: `/list/shipments/${shipment.id}`,
    });

    revalidateTransportData();

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to create shipment", "createshipment"),
    };
  }
}

// ==================== Update Shipment ====================

export async function updateShipment(currentState: FormActionState, formData: ShipmentSchema) {
  const parsed = parseActionInput(updateShipmentInputSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    // Ensure all date fields are properly handled
    const processDate = (date: Date | string | null | undefined): Date | null => {
      if (!date) return null;
      if (date instanceof Date) {
        if (isNaN(date.getTime())) return null;
        return date;
      }
      try {
        const parsed = new Date(date);
        if (isNaN(parsed.getTime())) return null;
        return parsed;
      } catch {
        return null;
      }
    };

    const processedFormData = {
      ...formData,
      pickupDate: processDate(formData.pickupDate),
      deliveryDate: processDate(formData.deliveryDate),
      tripId: formData.tripId === "" ? null : formData.tripId,
    };

    const existingShipment = await prisma.shipment.findUnique({
      where: { id: processedFormData.id },
    });

    if (!existingShipment) {
      return {
        success: false,
        error: "Shipment not found",
      };
    }

    if (
      processedFormData.clientId &&
      processedFormData.clientId !== existingShipment.clientId &&
      existingShipment.status !== "PENDING"
    ) {
      return {
        success: false,
        error: "The client can only be changed while the shipment is still pending.",
      };
    }

    // Validate client if provided
    if (processedFormData.clientId) {
      const client = await prisma.clientProfile.findUnique({
        where: { id: processedFormData.clientId },
      });

      if (!client) {
        return {
          success: false,
          error: "Client not found",
        };
      }
    }

    const nextTripId =
      processedFormData.tripId !== undefined ? processedFormData.tripId : existingShipment.tripId;
    const trip = nextTripId
      ? await prisma.trip.findUnique({
          where: { id: nextTripId },
        })
      : null;

    if (nextTripId && !trip) {
      return {
        success: false,
        error: "Trip not found",
      };
    }

    const resolvedStatus = resolveShipmentStatus({
      currentStatus: existingShipment.status,
      requestedStatus: processedFormData.status || existingShipment.status,
      nextTripStatus: trip?.status ?? null,
    });

    if (resolvedStatus.error) {
      return {
        success: false,
        error: resolvedStatus.error,
      };
    }

    // Check if tracking number is being changed and if it already exists
    if (processedFormData.trackingNumber && processedFormData.trackingNumber !== existingShipment.trackingNumber) {
      const existing = await prisma.shipment.findUnique({
        where: { trackingNumber: processedFormData.trackingNumber },
      });

      if (existing) {
        return {
          success: false,
          error: "A shipment with this tracking number already exists",
        };
      }
    }

    const updateData: Prisma.ShipmentUncheckedUpdateInput = {};

    if (processedFormData.clientId) updateData.clientId = processedFormData.clientId;
    if (processedFormData.tripId !== undefined) updateData.tripId = processedFormData.tripId;
    if (processedFormData.trackingNumber) updateData.trackingNumber = processedFormData.trackingNumber;
    if (processedFormData.description) updateData.description = processedFormData.description;
    if (processedFormData.weight !== undefined) updateData.weight = processedFormData.weight || null;
    if (processedFormData.volume !== undefined) updateData.volume = processedFormData.volume || null;
    if (processedFormData.price !== undefined) updateData.price = processedFormData.price;
    if (processedFormData.pickupAddress) updateData.pickupAddress = processedFormData.pickupAddress;
    if (processedFormData.deliveryAddress) updateData.deliveryAddress = processedFormData.deliveryAddress;
    if (processedFormData.priority) updateData.priority = processedFormData.priority;
    updateData.status = resolvedStatus.status;
    if (processedFormData.pickupDate !== undefined) updateData.pickupDate = processedFormData.pickupDate;
    if (processedFormData.deliveryDate !== undefined) updateData.deliveryDate = processedFormData.deliveryDate;
    if (resolvedStatus.status === "IN_TRANSIT" && !updateData.pickupDate && !existingShipment.pickupDate) {
      updateData.pickupDate = new Date();
    }
    if (resolvedStatus.status === "DELIVERED" && !updateData.deliveryDate && !existingShipment.deliveryDate) {
      updateData.deliveryDate = new Date();
    }

    // Check if status is changing
    const statusChanged = resolvedStatus.status !== existingShipment.status;

    const actor = await getActor();

    await prisma.shipment.update({
      where: { id: processedFormData.id },
      data: updateData,
    });

    if (statusChanged) {
      await recordAuditEvent({
        actor,
        entityType: "SHIPMENT",
        entityId: existingShipment.id,
        action: AUDIT_ACTION.STATUS_CHANGE,
        fromValue: existingShipment.status,
        toValue: resolvedStatus.status,
        detail: { source: "admin_update" },
      });
    }

    await syncTripTotalCost(existingShipment.tripId);
    if (nextTripId !== existingShipment.tripId) {
      await syncTripTotalCost(nextTripId);
    }

    // Notify client if status changed
    if (statusChanged) {
      const updatedShipment = await prisma.shipment.findUnique({
        where: { id: processedFormData.id },
        include: {
          client: {
            include: {
              user: {
                select: { id: true, name: true, email: true },
              },
            },
          },
        },
      });

      if (updatedShipment) {
        const copy = buildShipmentStatusChangeCopy(
          updatedShipment.trackingNumber,
          resolvedStatus.status,
        );
        await notifyClientShipmentUpdate({
          userId: updatedShipment.client.user.id,
          shipmentId: existingShipment.id,
          trackingNumber: updatedShipment.trackingNumber,
          title: copy.title,
          message: copy.message,
          statusLabel: copy.statusLabel,
          clientName: updatedShipment.client.user.name,
          clientEmail: updatedShipment.client.user.email,
        });
      }
    }

    revalidateTransportData();

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update shipment", "updateshipment"),
    };
  }
}

// ==================== Delete Shipment ====================

export async function deleteShipment(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    const shipment = await prisma.shipment.findUnique({
      where: { id },
    });

    if (!shipment) {
      return { success: false, error: "Shipment not found" };
    }

    // Only allow deletion of pending or cancelled shipments
    if (shipment.status !== "PENDING" && shipment.status !== "CANCELLED") {
      return {
        success: false,
        error: "Only a pending or cancelled shipment can be deleted.",
      };
    }

    await prisma.shipment.delete({
      where: { id },
    });

    await syncTripTotalCost(shipment.tripId);
    revalidateTransportData();

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: clientErrorMessage(error, "Failed to delete shipment", "deleteshipment") };
  }
}

// ==================== Update Shipment Status ====================

export async function updateShipmentStatus(shipmentId: string, status: ShipmentStatus) {
  const parsed = parseActionInput(shipmentStatusUpdateInputSchema, { shipmentId, status });
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  ({ shipmentId, status } = parsed.data as { shipmentId: string; status: ShipmentStatus });

  try {
    await requireRole("admin");
    const actor = await getActor();

    const shipment = await prisma.shipment.findUnique({
      where: { id: shipmentId },
    });

    if (!shipment) {
      return {
        success: false,
        error: "Shipment not found",
      };
    }

    if (!canTransitionShipmentStatus(shipment.status, status) || shipment.status === status) {
      return {
        success: false,
        error: `Cannot change status from ${shipment.status} to ${status}`,
      };
    }

    if ((status === "ASSIGNED" || status === "IN_TRANSIT" || status === "DELIVERED") && !shipment.tripId) {
      return {
        success: false,
        error: "Assign a trip before moving this shipment past pending",
      };
    }

    if (status === "IN_TRANSIT") {
      const trip = await prisma.trip.findUnique({
        where: { id: shipment.tripId! },
        select: { status: true },
      });
      if (trip?.status !== "ONGOING") {
        return {
          success: false,
          error: "Start the trip before marking the shipment in transit",
        };
      }
    }

    const updateData: Prisma.ShipmentUncheckedUpdateInput = { status };

    if (status === "IN_TRANSIT" && !shipment.pickupDate) {
      updateData.pickupDate = new Date();
    }

    // If delivering shipment, set delivery date if not set
    if (status === "DELIVERED" && !shipment.deliveryDate) {
      updateData.deliveryDate = new Date();
    }

    await prisma.shipment.update({
      where: { id: shipmentId },
      data: updateData,
    });

    await recordAuditEvent({
      actor,
      entityType: "SHIPMENT",
      entityId: shipmentId,
      action: AUDIT_ACTION.STATUS_CHANGE,
      fromValue: shipment.status,
      toValue: status,
      detail: { source: "admin_status_update" },
    });

    await syncTripTotalCost(shipment.tripId);

    // Notify client about status change
    const updatedShipment = await prisma.shipment.findUnique({
      where: { id: shipmentId },
      include: {
        client: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    if (updatedShipment) {
      const copy = buildShipmentStatusChangeCopy(updatedShipment.trackingNumber, status);
      await notifyClientShipmentUpdate({
        userId: updatedShipment.client.user.id,
        shipmentId,
        trackingNumber: updatedShipment.trackingNumber,
        title: copy.title,
        message: copy.message,
        statusLabel: copy.statusLabel,
        clientName: updatedShipment.client.user.name,
        clientEmail: updatedShipment.client.user.email,
      });
    }

    revalidateTransportData();

    return {
      success: true,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update shipment status", "updateshipmentstatus"),
    };
  }
}

// ==================== Client Shipment Request ====================

/**
 * Generate a unique tracking number
 * Format: TRK-YYYYMMDD-XXXX (e.g., TRK-20250115-0001)
 */
export async function requestShipment(currentState: FormActionState, formData: ClientShipmentRequestSchema) {
  const parsed = parseActionInput(clientShipmentRequestSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    // Require client role (not admin)
    await requireRole("client");

    const { userId } = await auth();
    if (!userId) {
      return {
        success: false,
        error: "Unauthorized",
      };
    }

    // Get client profile for the logged-in user
    const clientProfile = await prisma.clientProfile.findUnique({
      where: { userId },
      include: { user: true },
    });

    if (!clientProfile) {
      return {
        success: false,
        error: "Client profile not found. Please contact administrator.",
      };
    }

    const throttleMsg = await shipmentRequestThrottleMessage(clientProfile.id);
    if (throttleMsg) {
      return { success: false, error: throttleMsg };
    }

    const trackingNumber = await allocateUniqueTrackingNumber(async (candidate) => {
      const existing = await prisma.shipment.findUnique({ where: { trackingNumber: candidate } });
      return existing != null;
    });

    if (!trackingNumber) {
      return {
        success: false,
        error: "Failed to generate unique tracking number. Please try again.",
      };
    }

    // Create shipment with auto-assigned values
    const shipment = await prisma.shipment.create({
      data: {
        clientId: clientProfile.id,
        tripId: null, // Will be assigned by admin later
        trackingNumber: trackingNumber,
        description: formData.description,
        weight: formData.weight || null,
        volume: formData.volume || null,
        price: 0, // Admin will set price later
        pickupAddress: formData.pickupAddress,
        deliveryAddress: formData.deliveryAddress,
        priority: formData.priority || "NORMAL",
        status: "PENDING", // Always starts as PENDING
        pickupDate: formData.pickupDate || null,
        deliveryDate: null,
      },
    });

    // Notify client about shipment request
    await createNotification({
      userId: clientProfile.user.id,
      title: "Shipment Request Received",
      message: `Your shipment request ${shipment.trackingNumber} has been received`,
      type: "SHIPMENT",
      link: `/list/shipments/${shipment.id}`,
    });

    await notifyAdmins({
      title: "New Shipment Request",
      message: `${clientProfile.user.name} requested shipment ${shipment.trackingNumber}`,
      type: "SHIPMENT",
      link: `/list/shipments/${shipment.id}`,
    });

    revalidateTransportData();

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to create shipment request", "createshipmentrequest"),
    };
  }
}

// ==================== Assign Shipment to Trip ====================

export async function assignShipmentToTrip(shipmentId: string, tripId: string) {
  const parsed = parseActionInput(assignShipmentToTripInputSchema, { shipmentId, tripId });
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  ({ shipmentId, tripId } = parsed.data);

  try {
    const actor = await getActor();
    await requireRole("admin");

    const assigned = await assignPendingShipmentToTrip(actor, shipmentId, tripId);
    if (!assigned.ok) {
      return { success: false, error: assigned.error };
    }

    const clientUser = await prisma.user.findUnique({
      where: { id: assigned.clientUserId },
      select: { name: true, email: true },
    });
    if (clientUser) {
      const copy = buildShipmentStatusChangeCopy(assigned.trackingNumber, assigned.assignedStatus);
      await notifyClientShipmentUpdate({
        userId: assigned.clientUserId,
        shipmentId,
        trackingNumber: assigned.trackingNumber,
        title: copy.title,
        message: copy.message,
        statusLabel: copy.statusLabel,
        clientName: clientUser.name,
        clientEmail: clientUser.email,
      });
    }

    revalidateTransportData();

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to assign shipment to trip", "assignshipmenttotrip"),
    };
  }
}

// ==================== Get Available Trips for Assignment ====================

export async function getAvailableTripsForAssignment(shipmentId?: string) {
  try {
    await requireRole("admin");

    // Get shipment details if provided (for route matching)
    let shipment = null;
    if (shipmentId) {
      shipment = await prisma.shipment.findUnique({
        where: { id: shipmentId },
      });
    }

    // Get trips that are PLANNED or ONGOING (available for assignment)
    const trips = await prisma.trip.findMany({
      where: {
        status: {
          in: ["PLANNED", "ONGOING"],
        },
      },
      include: {
        driver: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        vehicle: {
          select: {
            id: true,
            plateNumber: true,
            brand: true,
            model: true,
          },
        },
        shipments: {
          select: {
            id: true,
          },
        },
        _count: {
          select: {
            shipments: true,
          },
        },
      },
      orderBy: {
        dateStart: "asc",
      },
    });

    // If shipment is provided, add route matching score
    const tripsWithScore = trips.map((trip) => {
      let matchScore = 0;
      let matchReason = "";

      if (shipment) {
        // Check if pickup/delivery addresses match trip route
        const pickupMatch = 
          trip.departure.toLowerCase().includes(shipment.pickupAddress.toLowerCase()) ||
          shipment.pickupAddress.toLowerCase().includes(trip.departure.toLowerCase());
        const deliveryMatch = 
          trip.destination.toLowerCase().includes(shipment.deliveryAddress.toLowerCase()) ||
          shipment.deliveryAddress.toLowerCase().includes(trip.destination.toLowerCase());

        if (pickupMatch && deliveryMatch) {
          matchScore = 100;
          matchReason = "Perfect route match";
        } else if (pickupMatch || deliveryMatch) {
          matchScore = 50;
          matchReason = pickupMatch ? "Pickup location matches" : "Delivery location matches";
        }
      }

      return {
        id: trip.id,
        departure: trip.departure,
        destination: trip.destination,
        dateStart: trip.dateStart,
        dateEnd: trip.dateEnd,
        status: trip.status,
        driver: {
          id: trip.driver.id,
          name: trip.driver.user.name,
          email: trip.driver.user.email,
        },
        vehicle: {
          id: trip.vehicle.id,
          plateNumber: trip.vehicle.plateNumber,
          brand: trip.vehicle.brand,
          model: trip.vehicle.model,
        },
        shipmentCount: trip._count.shipments,
        matchScore,
        matchReason,
      };
    });

    // Sort by match score (highest first), then by date
    tripsWithScore.sort((a, b) => {
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      return a.dateStart.getTime() - b.dateStart.getTime();
    });

    return tripsWithScore;
  } catch (error: unknown) {
    console.error("Error fetching available trips:", error);
    return [];
  }
}

