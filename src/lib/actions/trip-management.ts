"use server";

import { prisma } from "@/lib/prisma";
import { getActor, requireRole } from "@/lib/rbac";
import { transitionTrip } from "@/lib/services/trip-transition";
import {
  smartSuggestionsDateInputSchema,
  tripSchema,
  tripStatusUpdateInputSchema,
  updateTripInputSchema,
  type TripSchema,
} from "@/lib/FormValidationSchema";
import { parseActionInput, parseFormDataId } from "@/lib/parse-action-input";
import { createNotification } from "@/lib/create-notification";
import { notifyClientsOnTripShipmentMove } from "@/lib/trip-client-notifications";
import {
  activeTripOverlapWhere,
  isFinishedTripStatus,
  revalidateTransportData,
  syncTripTotalCost,
} from "@/lib/trip-rules";
import { clientErrorMessage } from "@/lib/safe-action";

// ==================== Types ====================

type TripStatus = "PLANNED" | "ONGOING" | "COMPLETED" | "CANCELLED";

type CurrentState = {
  success: boolean;
  error: boolean | string;
};

// ==================== Create Trip ====================

export async function createTrip(currentState: CurrentState, formData: TripSchema) {
  const parsed = parseActionInput(tripSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    // Validate driver exists and is active
    const driver = await prisma.driverProfile.findUnique({
      where: { id: formData.driverId },
      include: { user: true },
    });

    if (!driver) {
      return {
        success: false,
        error: "Driver not found",
      };
    }

    if (driver.status !== "ACTIVE") {
      return {
        success: false,
        error: "Driver is not active",
      };
    }

    if (!driver.user.isActive) {
      return {
        success: false,
        error: "This driver's user account is inactive. Reactivate the user before assigning trips.",
      };
    }

    // Validate vehicle exists and is available
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: formData.vehicleId },
    });

    if (!vehicle) {
      return {
        success: false,
        error: "Vehicle not found",
      };
    }

    if (vehicle.status !== "ACTIVE") {
      return {
        success: false,
        error: "Vehicle is not active",
      };
    }

    if (formData.dateEnd && formData.dateStart && formData.dateEnd < formData.dateStart) {
      return {
        success: false,
        error: "End date must be after the start date",
      };
    }

    // Check for overlapping trips. A null dateEnd is an open-ended assignment.
    const overlappingTrip = await prisma.trip.findFirst({
      where: {
        AND: [
          activeTripOverlapWhere(formData.dateStart, formData.dateEnd),
          {
            OR: [
              { driverId: formData.driverId },
              { vehicleId: formData.vehicleId },
            ],
          },
        ],
      },
    });

    if (overlappingTrip) {
      return {
        success: false,
        error: "Driver or vehicle is already assigned to another trip during this time",
      };
    }

    const trip = await prisma.trip.create({
      data: {
        driverId: formData.driverId,
        vehicleId: formData.vehicleId,
        departure: formData.departure,
        destination: formData.destination,
        dateStart: formData.dateStart,
        dateEnd: formData.dateEnd || null,
        estimatedDuration: formData.estimatedDuration || null,
        distance: formData.distance || null,
        totalCost: 0,
        notes: formData.notes || null,
        status: "PLANNED",
      },
    });

    // Notify driver about new trip assignment
    await createNotification({
      userId: driver.user.id,
      title: "New Trip Assigned",
      message: `You have been assigned a new trip: ${formData.departure} → ${formData.destination}`,
      type: "TRIP_UPDATE",
      link: `/list/trips/${trip.id}`,
    });

    revalidateTransportData();

    return {
      success: true,
      error: false,
      tripId: trip.id,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to create trip", "createTrip"),
    };
  }
}

// ==================== Update Trip ====================

export async function updateTrip(currentState: CurrentState, formData: TripSchema) {
  const parsed = parseActionInput(updateTripInputSchema, formData);
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  formData = parsed.data;

  try {
    await requireRole("admin");

    const existingTrip = await prisma.trip.findUnique({
      where: { id: formData.id },
    });

    if (!existingTrip) {
      return {
        success: false,
        error: "Trip not found",
      };
    }

    if (isFinishedTripStatus(existingTrip.status)) {
      const sameDriver = !formData.driverId || formData.driverId === existingTrip.driverId;
      const sameVehicle = !formData.vehicleId || formData.vehicleId === existingTrip.vehicleId;
      const sameDeparture = !formData.departure || formData.departure === existingTrip.departure;
      const sameDestination = !formData.destination || formData.destination === existingTrip.destination;
      const sameStart =
        !formData.dateStart || formData.dateStart.getTime() === existingTrip.dateStart.getTime();
      const sameEnd =
        formData.dateEnd === undefined ||
        (formData.dateEnd?.getTime() ?? null) === (existingTrip.dateEnd?.getTime() ?? null);
      const sameEstimated =
        formData.estimatedDuration === undefined ||
        (formData.estimatedDuration ?? null) === (existingTrip.estimatedDuration ?? null);
      const sameActual =
        formData.actualDuration === undefined ||
        (formData.actualDuration ?? null) === (existingTrip.actualDuration ?? null);
      const sameDistance =
        formData.distance === undefined ||
        (formData.distance != null ? Number(formData.distance) : null) ===
          (existingTrip.distance != null ? Number(existingTrip.distance) : null);

      if (
        !sameDriver ||
        !sameVehicle ||
        !sameDeparture ||
        !sameDestination ||
        !sameStart ||
        !sameEnd ||
        !sameEstimated ||
        !sameActual ||
        !sameDistance
      ) {
        return {
          success: false,
          error: "Finished trips can only be updated by editing notes.",
        };
      }

      await prisma.trip.update({
        where: { id: formData.id },
        data: { notes: formData.notes ?? null },
      });
      revalidateTransportData();
      return { success: true, error: false };
    }

    // Only a newly chosen driver or vehicle has to be active.
    // The edit form always resubmits the current assignment, and that person
    // or vehicle may have been retired after the trip finished.
    if (formData.driverId && formData.driverId !== existingTrip.driverId) {
      const driver = await prisma.driverProfile.findUnique({
        where: { id: formData.driverId },
      });

      if (!driver || driver.status !== "ACTIVE") {
        return {
          success: false,
          error: "Driver not found or not active",
        };
      }
    }

    if (formData.vehicleId && formData.vehicleId !== existingTrip.vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({
        where: { id: formData.vehicleId },
      });

      if (!vehicle || vehicle.status !== "ACTIVE") {
        return {
          success: false,
          error: "Vehicle not found or not active",
        };
      }
    }

    // Check for overlapping trips (excluding current trip)
    if (formData.driverId || formData.vehicleId || formData.dateStart || formData.dateEnd) {
      const dateStart = formData.dateStart || existingTrip.dateStart;
      const dateEnd = formData.dateEnd !== undefined ? formData.dateEnd || null : existingTrip.dateEnd;
      const driverId = formData.driverId || existingTrip.driverId;
      const vehicleId = formData.vehicleId || existingTrip.vehicleId;

      if (dateEnd && dateEnd < dateStart) {
        return {
          success: false,
          error: "End date must be after the start date",
        };
      }

      const overlappingTrip = await prisma.trip.findFirst({
        where: {
          id: { not: formData.id },
          AND: [
            activeTripOverlapWhere(dateStart, dateEnd),
            {
              OR: [{ driverId }, { vehicleId }],
            },
          ],
        },
      });

      if (overlappingTrip) {
        return {
          success: false,
          error: "Driver or vehicle is already assigned to another trip during this time",
        };
      }
    }

    const updateData: any = {};

    if (formData.driverId) updateData.driverId = formData.driverId;
    if (formData.vehicleId) updateData.vehicleId = formData.vehicleId;
    if (formData.departure) updateData.departure = formData.departure;
    if (formData.destination) updateData.destination = formData.destination;
    if (formData.dateStart) updateData.dateStart = formData.dateStart;
    if (formData.dateEnd !== undefined) updateData.dateEnd = formData.dateEnd || null;
    if (formData.estimatedDuration !== undefined) updateData.estimatedDuration = formData.estimatedDuration || null;
    if (formData.actualDuration !== undefined) updateData.actualDuration = formData.actualDuration || null;
    if (formData.distance !== undefined) updateData.distance = formData.distance || null;
    // Status is changed only by updateTripStatus. The edit form still submits the
    // status it loaded, and writing that value back skips the shipment workflow
    // and can rewind a trip that already started.
    // totalCost is recomputed from shipment prices. A value from the edit form must not replace it.
    if (formData.notes !== undefined) updateData.notes = formData.notes || null;

    await prisma.trip.update({
      where: { id: formData.id },
      data: updateData,
    });

    revalidateTransportData();

    return {
      success: true,
      error: false,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to update trip", "updateTrip"),
    };
  }
}

// ==================== Delete Trip ====================

export async function deleteTrip(formData: FormData) {
  const idParsed = parseFormDataId(formData);
  if (!idParsed.ok) {
    return { success: false, error: idParsed.error };
  }
  const id = idParsed.data.id;

  try {
    await requireRole("admin");

    const trip = await prisma.trip.findUnique({
      where: { id },
      include: {
        shipments: true,
        expenses: true,
        _count: { select: { issues: true } },
      },
    });

    if (!trip) {
      return { success: false, error: "Trip not found" };
    }

    // Check if trip has shipments or expenses
    if (trip.shipments.length > 0) {
      return {
        success: false,
        error: "This trip still has shipments. Remove or reassign them before deleting it.",
      };
    }

    if (trip.expenses.length > 0) {
      return {
        success: false,
        error: "This trip still has expenses. Delete those expenses first.",
      };
    }

    if (trip._count.issues > 0) {
      return {
        success: false,
        error: `This trip has ${trip._count.issues} reported issue${trip._count.issues === 1 ? "" : "s"}. Resolve or reassign them before deleting the trip.`,
      };
    }

    await prisma.trip.delete({
      where: { id },
    });

    revalidateTransportData();

    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: clientErrorMessage(error, "Failed to delete trip", "deleteTrip"),
    };
  }
}

// ==================== Update Trip Status ====================

export async function updateTripStatus(tripId: string, status: TripStatus) {
  const parsed = parseActionInput(tripStatusUpdateInputSchema, { tripId, status });
  if (!parsed.ok) {
    return { success: false, error: parsed.error };
  }
  ({ tripId, status } = parsed.data);

  try {
    await requireRole("admin");
    const actor = await getActor();
    const result = await transitionTrip(actor, tripId, status);
    if (!result.ok) {
      return { success: false, error: result.error };
    }

    await createNotification({
      userId: result.driver.userId,
      title: "Trip Status Updated",
      message: `Trip ${result.departure} → ${result.destination} is now ${status}`,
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
        title: "Trip Status Updated",
        message: `Trip ${result.departure} → ${result.destination} is now ${status}`,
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
      error: clientErrorMessage(error, "Failed to update trip status", "updateTripStatus"),
    };
  }
}

// ==================== Get Smart Driver Suggestions ====================

export async function getSmartDriverSuggestions(dateStart: Date, dateEnd?: Date | null) {
  const parsed = parseActionInput(smartSuggestionsDateInputSchema, { dateStart, dateEnd });
  if (!parsed.ok) {
    return [];
  }
  dateStart = parsed.data.dateStart;
  dateEnd = parsed.data.dateEnd;

  try {
    await requireRole("admin");

    // Get all active drivers
    const allDrivers = await prisma.driverProfile.findMany({
      where: {
        status: "ACTIVE",
        user: {
          isActive: true,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        trips: {
          where: {
            status: {
              in: ["PLANNED", "ONGOING"],
            },
            ...activeTripOverlapWhere(dateStart, dateEnd),
          },
          select: {
            id: true,
            departure: true,
            destination: true,
            dateStart: true,
            dateEnd: true,
          },
        },
        _count: {
          select: {
            trips: true,
          },
        },
      },
      orderBy: {
        user: {
          name: "asc",
        },
      },
    });

    // Score and rank drivers
    const driversWithScore = allDrivers.map((driver) => {
      let score = 100;
      let reasons: string[] = [];
      let availabilityStatus = "Available";

      // Check availability (no overlapping trips)
      if (driver.trips.length > 0) {
        score = 0;
        availabilityStatus = "Unavailable";
        reasons.push(`Has ${driver.trips.length} overlapping trip(s)`);
      } else {
        reasons.push("No overlapping trips");
      }

      // Prefer drivers with fewer total trips (less workload)
      const totalTrips = driver._count.trips;
      if (totalTrips === 0) {
        score += 20;
        reasons.push("No previous trips (fresh)");
      } else if (totalTrips < 5) {
        score += 10;
        reasons.push("Low workload");
      }

      return {
        id: driver.id,
        name: driver.user.name,
        email: driver.user.email || "",
        licenseNumber: driver.licenseNumber,
        experienceYears: driver.experienceYears,
        status: driver.status,
        score,
        availabilityStatus,
        reasons,
        overlappingTrips: driver.trips,
        totalTrips,
      };
    });

    // Sort by score (highest first), then by name
    driversWithScore.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.name.localeCompare(b.name);
    });

    return driversWithScore;
  } catch (error: any) {
    console.error("Error fetching smart driver suggestions:", error);
    return [];
  }
}

// ==================== Get Smart Vehicle Suggestions ====================

export async function getSmartVehicleSuggestions(dateStart: Date, dateEnd?: Date | null) {
  const parsed = parseActionInput(smartSuggestionsDateInputSchema, { dateStart, dateEnd });
  if (!parsed.ok) {
    return [];
  }
  dateStart = parsed.data.dateStart;
  dateEnd = parsed.data.dateEnd;

  try {
    await requireRole("admin");

    // Get all active vehicles
    const allVehicles = await prisma.vehicle.findMany({
      where: {
        status: "ACTIVE",
      },
      include: {
        trips: {
          where: {
            status: {
              in: ["PLANNED", "ONGOING"],
            },
            ...activeTripOverlapWhere(dateStart, dateEnd),
          },
          select: {
            id: true,
            departure: true,
            destination: true,
            dateStart: true,
            dateEnd: true,
          },
        },
        _count: {
          select: {
            trips: true,
          },
        },
      },
      orderBy: {
        plateNumber: "asc",
      },
    });

    // Score and rank vehicles
    const vehiclesWithScore = allVehicles.map((vehicle) => {
      let score = 100;
      let reasons: string[] = [];
      let availabilityStatus = "Available";

      // Check availability (no overlapping trips)
      if (vehicle.trips.length > 0) {
        score = 0;
        availabilityStatus = "Unavailable";
        reasons.push(`Has ${vehicle.trips.length} overlapping trip(s)`);
      } else {
        reasons.push("No overlapping trips");
      }

      // Prefer vehicles with lower mileage (newer/better condition)
      if (vehicle.mileage) {
        const mileage = Number(vehicle.mileage);
        if (mileage < 50000) {
          score += 15;
          reasons.push("Low mileage");
        } else if (mileage < 100000) {
          score += 5;
          reasons.push("Moderate mileage");
        }
      }

      // Prefer vehicles with fewer total trips (less wear)
      const totalTrips = vehicle._count.trips;
      if (totalTrips < 10) {
        score += 10;
        reasons.push("Low usage");
      }

      return {
        id: vehicle.id,
        plateNumber: vehicle.plateNumber,
        brand: vehicle.brand,
        model: vehicle.model,
        type: vehicle.type,
        mileage: vehicle.mileage ? Number(vehicle.mileage) : null,
        status: vehicle.status,
        capacityWeight: vehicle.capacityWeight ? Number(vehicle.capacityWeight) : null,
        capacityVolume: vehicle.capacityVolume ? Number(vehicle.capacityVolume) : null,
        score,
        availabilityStatus,
        reasons,
        overlappingTrips: vehicle.trips,
        totalTrips,
      };
    });

    // Sort by score (highest first), then by plate number
    vehiclesWithScore.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.plateNumber.localeCompare(b.plateNumber);
    });

    return vehiclesWithScore;
  } catch (error: any) {
    console.error("Error fetching smart vehicle suggestions:", error);
    return [];
  }
}

