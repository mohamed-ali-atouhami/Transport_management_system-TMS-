"use server";

import { prisma } from "@/lib/prisma";
import { clientErrorMessage } from "@/lib/safe-action";
import { requireRole } from "@/lib/rbac";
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
import { createNotification } from "@/lib/create-notification";
import { revalidateTransportData, syncTripTotalCost } from "@/lib/trip-rules";
import {
  canTransitionShipmentStatus,
  resolveShipmentStatus,
  statusForNewShipment,
} from "@/lib/shipment-status";
import { capacityExceededMessage } from "@/lib/shipment-capacity";
import { allocateUniqueTrackingNumber } from "@/lib/tracking-number";

// ==================== Types ====================

type ShipmentStatus = "PENDING" | "ASSIGNED" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED";

type CurrentState = {
  success: boolean;
  error: boolean | string;
};

// ==================== Create Shipment ====================

export async function createShipment(currentState: CurrentState, formData: ShipmentSchema) {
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

export async function updateShipment(currentState: CurrentState, formData: ShipmentSchema) {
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

    const updateData: any = {};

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

    await prisma.shipment.update({
      where: { id: processedFormData.id },
      data: updateData,
    });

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
                select: { id: true },
              },
            },
          },
        },
      });

      if (updatedShipment) {
        let title = "Shipment Status Updated";
        let message = `Shipment ${updatedShipment.trackingNumber} is now ${resolvedStatus.status}`;

        if (resolvedStatus.status === "DELIVERED") {
          title = "Shipment Delivered";
          message = `Your shipment ${updatedShipment.trackingNumber} has been delivered`;
        }

        await createNotification({
          userId: updatedShipment.client.user.id,
          title,
          message,
          type: "SHIPMENT",
          link: `/list/shipments/${processedFormData.id}`,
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

    const updateData: any = { status };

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

    await syncTripTotalCost(shipment.tripId);

    // Notify client about status change
    const updatedShipment = await prisma.shipment.findUnique({
      where: { id: shipmentId },
      include: {
        client: {
          include: {
            user: {
              select: { id: true },
            },
          },
        },
      },
    });

    if (updatedShipment) {
      let title = "Shipment Status Updated";
      let message = `Shipment ${updatedShipment.trackingNumber} is now ${status}`;

      if (status === "DELIVERED") {
        title = "Shipment Delivered";
        message = `Your shipment ${updatedShipment.trackingNumber} has been delivered`;
      }

      await createNotification({
        userId: updatedShipment.client.user.id,
        title,
        message,
        type: "SHIPMENT",
        link: `/list/shipments/${shipmentId}`,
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
export async function requestShipment(currentState: CurrentState, formData: ClientShipmentRequestSchema) {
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

    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true },
    });

    for (const admin of admins) {
      await createNotification({
        userId: admin.id,
        title: "New Shipment Request",
        message: `${clientProfile.user.name} requested shipment ${shipment.trackingNumber}`,
        type: "SHIPMENT",
        link: `/list/shipments/${shipment.id}`,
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
    await requireRole("admin");

    // Validate shipment exists and is pending
    const shipment = await prisma.shipment.findUnique({
      where: { id: shipmentId },
      include: { trip: true },
    });

    if (!shipment) {
      return {
        success: false,
        error: "Shipment not found",
      };
    }

    if (shipment.status !== "PENDING") {
      return {
        success: false,
        error: "Only pending shipments can be assigned to trips",
      };
    }

    // Validate trip exists and is available (PLANNED or ONGOING)
    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        shipments: {
          select: { weight: true, volume: true },
        },
        vehicle: {
          select: { capacityWeight: true, capacityVolume: true },
        },
      },
    });

    if (!trip) {
      return {
        success: false,
        error: "Trip not found",
      };
    }

    const toLoadLine = (line: { weight: typeof shipment.weight; volume: typeof shipment.volume }) => ({
      weight: line.weight != null ? Number(line.weight) : null,
      volume: line.volume != null ? Number(line.volume) : null,
    });

    const capacityError = capacityExceededMessage(
      {
        capacityWeight: trip.vehicle.capacityWeight ? Number(trip.vehicle.capacityWeight) : null,
        capacityVolume: trip.vehicle.capacityVolume ? Number(trip.vehicle.capacityVolume) : null,
      },
      trip.shipments.map(toLoadLine),
      toLoadLine(shipment),
    );
    if (capacityError) {
      return { success: false, error: capacityError };
    }

    if (trip.status !== "PLANNED" && trip.status !== "ONGOING") {
      return {
        success: false,
        error: "Shipments can only be assigned to planned or ongoing trips",
      };
    }

    // A shipment put on a trip that is already moving must enter IN_TRANSIT.
    // Leaving it ASSIGNED means trip completion never marks it delivered.
    const assignedStatus = trip.status === "ONGOING" ? "IN_TRANSIT" : "ASSIGNED";

    await prisma.$transaction(async (tx) => {
      await tx.shipment.update({
        where: { id: shipmentId },
        data: {
          tripId: tripId,
          status: assignedStatus,
          ...(assignedStatus === "IN_TRANSIT" && !shipment.pickupDate
            ? { pickupDate: new Date() }
            : {}),
        },
      });

      await syncTripTotalCost(tripId, tx);
    });

    // Notify client about shipment assignment
    const updatedShipment = await prisma.shipment.findUnique({
      where: { id: shipmentId },
      include: {
        client: {
          include: {
            user: {
              select: { id: true },
            },
          },
        },
      },
    });

    if (updatedShipment) {
      await createNotification({
        userId: updatedShipment.client.user.id,
        title: "Shipment Assigned",
        message: `Your shipment ${updatedShipment.trackingNumber} has been assigned to a trip`,
        type: "SHIPMENT",
        link: `/list/shipments/${shipmentId}`,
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
  } catch (error: any) {
    console.error("Error fetching available trips:", error);
    return [];
  }
}

