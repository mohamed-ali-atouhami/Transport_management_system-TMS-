import type { ShipmentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { syncTripTotalCost } from "@/lib/domain/trip-rules";
import { capacityExceededMessage } from "@/lib/domain/shipment-capacity";
import type { Actor } from "@/lib/auth/rbac";
import { AUDIT_ACTION, recordAuditEvent } from "@/lib/audit";

export type AssignShipmentToTripResult =
  | {
      ok: true;
      shipmentId: string;
      tripId: string;
      trackingNumber: string;
      clientUserId: string;
      assignedStatus: ShipmentStatus;
    }
  | { ok: false; error: string };

function toLoadLine(line: { weight: unknown; volume: unknown }) {
  return {
    weight: line.weight != null ? Number(line.weight) : null,
    volume: line.volume != null ? Number(line.volume) : null,
  };
}

/**
 * Assign a PENDING shipment to a PLANNED/ONGOING trip and sync trip total cost (transaction).
 */
export async function assignPendingShipmentToTrip(
  actor: Actor,
  shipmentId: string,
  tripId: string,
): Promise<AssignShipmentToTripResult> {
  const shipment = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: {
      trip: true,
      client: {
        include: {
          user: { select: { id: true } },
        },
      },
    },
  });

  if (!shipment) {
    return { ok: false, error: "Shipment not found" };
  }

  if (shipment.status !== "PENDING") {
    return { ok: false, error: "Only pending shipments can be assigned to trips" };
  }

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
    return { ok: false, error: "Trip not found" };
  }

  const capacityError = capacityExceededMessage(
    {
      capacityWeight: trip.vehicle.capacityWeight ? Number(trip.vehicle.capacityWeight) : null,
      capacityVolume: trip.vehicle.capacityVolume ? Number(trip.vehicle.capacityVolume) : null,
    },
    trip.shipments.map(toLoadLine),
    toLoadLine(shipment),
  );
  if (capacityError) {
    return { ok: false, error: capacityError };
  }

  if (trip.status !== "PLANNED" && trip.status !== "ONGOING") {
    return {
      ok: false,
      error: "Shipments can only be assigned to planned or ongoing trips",
    };
  }

  const assignedStatus: ShipmentStatus = trip.status === "ONGOING" ? "IN_TRANSIT" : "ASSIGNED";

  await prisma.$transaction(async (tx) => {
    await tx.shipment.update({
      where: { id: shipmentId },
      data: {
        tripId,
        status: assignedStatus,
        ...(assignedStatus === "IN_TRANSIT" && !shipment.pickupDate
          ? { pickupDate: new Date() }
          : {}),
      },
    });

    await syncTripTotalCost(tripId, tx);

    await recordAuditEvent(
      {
        actor,
        entityType: "SHIPMENT",
        entityId: shipmentId,
        action: AUDIT_ACTION.STATUS_CHANGE,
        fromValue: "PENDING",
        toValue: assignedStatus,
        detail: { tripId, source: "assign_to_trip" },
      },
      tx,
    );
  });

  return {
    ok: true,
    shipmentId,
    tripId,
    trackingNumber: shipment.trackingNumber,
    clientUserId: shipment.client.user.id,
    assignedStatus,
  };
}