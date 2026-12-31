import type { TripStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/auth/rbac";
import { syncTripTotalCost } from "@/lib/domain/trip-rules";
import {
  DRIVER_ALLOWED_TRIP_TRANSITIONS,
  DRIVER_CANNOT_CANCEL_TRIP_MESSAGE,
} from "@/lib/auth/driver-policy";
import type { ClientShipmentMoveKind } from "@/lib/domain/trip-client-notifications";
import { AUDIT_ACTION, recordAuditEvent } from "@/lib/audit";

const ADMIN_ALLOWED_TRIP_TRANSITIONS: Record<TripStatus, TripStatus[]> = {
  PLANNED: ["ONGOING", "CANCELLED"],
  ONGOING: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

type TripWithShipments = {
  id: string;
  driverId: string;
  departure: string;
  destination: string;
  status: TripStatus;
  dateStart: Date;
  dateEnd: Date | null;
  actualDuration: number | null;
  shipments: {
    id: string;
    status: string;
    pickupDate: Date | null;
    deliveryDate: Date | null;
  }[];
};

export type TripTransitionSuccess = {
  ok: true;
  tripId: string;
  status: TripStatus;
  previousStatus: TripStatus;
  departure: string;
  destination: string;
  driver: { userId: string; name: string };
  clientShipmentIds: string[];
  clientShipmentMove: ClientShipmentMoveKind | null;
  initiatedBy: "admin" | "driver";
};

export type TripTransitionResult = TripTransitionSuccess | { ok: false; error: string };

function allowedTargets(actor: Actor, from: TripStatus): TripStatus[] {
  if (actor.role === "admin") {
    return ADMIN_ALLOWED_TRIP_TRANSITIONS[from];
  }
  if (actor.role === "driver") {
    return DRIVER_ALLOWED_TRIP_TRANSITIONS[from];
  }
  return [];
}

async function assertDriverMayTransition(actor: Actor, trip: TripWithShipments, status: TripStatus) {
  if (actor.role !== "driver" || !actor.driverProfileId) {
    return { ok: false as const, error: "Unauthorized" };
  }

  if (status === "CANCELLED") {
    return { ok: false as const, error: DRIVER_CANNOT_CANCEL_TRIP_MESSAGE };
  }

  const driverProfile = await prisma.driverProfile.findUnique({
    where: { id: actor.driverProfileId },
    include: { user: { select: { isActive: true, name: true, id: true } } },
  });

  if (!driverProfile) {
    return { ok: false as const, error: "Driver profile not found" };
  }

  if (!driverProfile.user.isActive || driverProfile.status !== "ACTIVE") {
    return {
      ok: false as const,
      error: "This driver account is not active, so the trip cannot be updated",
    };
  }

  if (trip.driverId !== driverProfile.id) {
    return { ok: false as const, error: "You can only update your own trips" };
  }

  return { ok: true as const, driverUser: driverProfile.user };
}

type ShipmentWorkflowResult = {
  clientShipmentIds: string[];
  clientShipmentMove: ClientShipmentMoveKind | null;
};

async function applyShipmentWorkflow(
  tx: Prisma.TransactionClient,
  trip: TripWithShipments,
  status: TripStatus,
  actor: Actor,
): Promise<ShipmentWorkflowResult> {
  const now = new Date();
  let clientShipmentIds: string[] = [];
  let clientShipmentMove: ClientShipmentMoveKind | null = null;

  if (status === "ONGOING" && trip.status === "PLANNED") {
    const assignedShipments = trip.shipments.filter((s) => s.status === "ASSIGNED");

    if (assignedShipments.length > 0) {
      await tx.shipment.updateMany({
        where: {
          id: { in: assignedShipments.map((s) => s.id) },
          status: "ASSIGNED",
        },
        data: { status: "IN_TRANSIT" },
      });

      for (const shipment of assignedShipments) {
        if (!shipment.pickupDate) {
          await tx.shipment.update({
            where: { id: shipment.id },
            data: { pickupDate: now },
          });
        }
      }

      clientShipmentIds = assignedShipments.map((s) => s.id);
      clientShipmentMove = "IN_TRANSIT";

      for (const shipment of assignedShipments) {
        await recordAuditEvent(
          {
            actor,
            entityType: "SHIPMENT",
            entityId: shipment.id,
            action: AUDIT_ACTION.STATUS_CHANGE,
            fromValue: "ASSIGNED",
            toValue: "IN_TRANSIT",
            detail: { tripId: trip.id, source: "trip_transition" },
          },
          tx,
        );
      }
    }
  } else if (status === "COMPLETED" && trip.status === "ONGOING") {
    const deliverableShipments = trip.shipments.filter(
      (s) => s.status === "IN_TRANSIT" || s.status === "ASSIGNED",
    );

    if (deliverableShipments.length > 0) {
      await tx.shipment.updateMany({
        where: {
          id: { in: deliverableShipments.map((s) => s.id) },
          status: { in: ["IN_TRANSIT", "ASSIGNED"] },
        },
        data: { status: "DELIVERED" },
      });

      for (const shipment of deliverableShipments) {
        if (!shipment.deliveryDate) {
          await tx.shipment.update({
            where: { id: shipment.id },
            data: { deliveryDate: now },
          });
        }
      }

      clientShipmentIds = deliverableShipments.map((s) => s.id);
      clientShipmentMove = "DELIVERED";

      for (const shipment of deliverableShipments) {
        const fromStatus =
          shipment.status === "ASSIGNED" || shipment.status === "IN_TRANSIT"
            ? shipment.status
            : "IN_TRANSIT";
        await recordAuditEvent(
          {
            actor,
            entityType: "SHIPMENT",
            entityId: shipment.id,
            action: AUDIT_ACTION.STATUS_CHANGE,
            fromValue: fromStatus,
            toValue: "DELIVERED",
            detail: { tripId: trip.id, source: "trip_transition" },
          },
          tx,
        );
      }
    }
  } else if (status === "CANCELLED") {
    const cancellableShipments = trip.shipments.filter(
      (s) => s.status !== "DELIVERED" && s.status !== "CANCELLED",
    );

    if (cancellableShipments.length > 0) {
      await tx.shipment.updateMany({
        where: {
          id: { in: cancellableShipments.map((s) => s.id) },
          status: { notIn: ["DELIVERED", "CANCELLED"] },
        },
        data: { status: "CANCELLED" },
      });

      clientShipmentIds = cancellableShipments.map((s) => s.id);
      clientShipmentMove = "CANCELLED";

      for (const shipment of cancellableShipments) {
        await recordAuditEvent(
          {
            actor,
            entityType: "SHIPMENT",
            entityId: shipment.id,
            action: AUDIT_ACTION.STATUS_CHANGE,
            fromValue: shipment.status,
            toValue: "CANCELLED",
            detail: { tripId: trip.id, source: "trip_transition" },
          },
          tx,
        );
      }
    }

    await syncTripTotalCost(trip.id, tx);
  }

  return { clientShipmentIds, clientShipmentMove };
}

/**
 * Authoritative trip status transition (trip row + shipment workflow). Callers send notifications.
 */
export async function transitionTrip(
  actor: Actor,
  tripId: string,
  status: TripStatus,
): Promise<TripTransitionResult> {
  if (actor.role !== "admin" && actor.role !== "driver") {
    return { ok: false, error: "Unauthorized" };
  }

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
      driver: {
        include: {
          user: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!trip) {
    return { ok: false, error: "Trip not found" };
  }

  const tripSnapshot: TripWithShipments = {
    id: trip.id,
    driverId: trip.driverId,
    departure: trip.departure,
    destination: trip.destination,
    status: trip.status,
    dateStart: trip.dateStart,
    dateEnd: trip.dateEnd,
    actualDuration: trip.actualDuration,
    shipments: trip.shipments,
  };

  let initiatedBy: "admin" | "driver";
  if (actor.role === "admin") {
    initiatedBy = "admin";
  } else {
    const driverGate = await assertDriverMayTransition(actor, tripSnapshot, status);
    if (!driverGate.ok) {
      return { ok: false, error: driverGate.error };
    }
    initiatedBy = "driver";
  }

  const targets = allowedTargets(actor, trip.status);
  if (!targets.includes(status)) {
    return {
      ok: false,
      error: `Cannot change status from ${trip.status} to ${status}`,
    };
  }

  const previousStatus = trip.status;
  let clientShipmentIds: string[] = [];
  let clientShipmentMove: ClientShipmentMoveKind | null = null;

  await prisma.$transaction(async (tx) => {
    const updateData: Prisma.TripUpdateInput = { status };

    if (status === "COMPLETED" && !trip.dateEnd) {
      updateData.dateEnd = new Date();
    }

    if (status === "COMPLETED" && !trip.actualDuration) {
      const end =
        (updateData.dateEnd as Date | undefined) ?? trip.dateEnd ?? new Date();
      const duration = Math.round(
        (new Date(end).getTime() - new Date(trip.dateStart).getTime()) / (1000 * 60),
      );
      updateData.actualDuration = Math.max(duration, 0);
    }

    await tx.trip.update({
      where: { id: tripId },
      data: updateData,
    });

    await recordAuditEvent(
      {
        actor,
        entityType: "TRIP",
        entityId: tripId,
        action: AUDIT_ACTION.STATUS_CHANGE,
        fromValue: previousStatus,
        toValue: status,
        detail: { initiatedBy },
      },
      tx,
    );

    const workflow = await applyShipmentWorkflow(tx, tripSnapshot, status, actor);
    clientShipmentIds = workflow.clientShipmentIds;
    clientShipmentMove = workflow.clientShipmentMove;
  });

  return {
    ok: true,
    tripId,
    status,
    previousStatus,
    departure: trip.departure,
    destination: trip.destination,
    driver: {
      userId: trip.driver.user.id,
      name: trip.driver.user.name,
    },
    clientShipmentIds,
    clientShipmentMove,
    initiatedBy,
  };
}