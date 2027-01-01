import { prisma } from "@/lib/prisma";
import { notifyClientShipmentUpdate } from "@/lib/domain/shipment-client-notifications";

export type ClientShipmentMoveKind = "IN_TRANSIT" | "DELIVERED" | "CANCELLED";

type Route = { departure: string; destination: string };

export function buildClientShipmentMoveCopy(
  kind: ClientShipmentMoveKind,
  trackingNumbers: string[],
  route: Route,
): { title: string; message: string; statusLabel: string } {
  const single = trackingNumbers.length === 1;
  const trackingLabel = single ? trackingNumbers[0] : `${trackingNumbers.length} shipments`;

  switch (kind) {
    case "IN_TRANSIT":
      return {
        title: single ? "Shipment in transit" : "Shipments in transit",
        message: single
          ? `Your shipment ${trackingLabel} is in transit on the trip ${route.departure} → ${route.destination}.`
          : `Your shipments (${trackingNumbers.join(", ")}) are in transit on the trip ${route.departure} → ${route.destination}.`,
        statusLabel: "In transit",
      };
    case "DELIVERED":
      return {
        title: single ? "Shipment delivered" : "Shipments delivered",
        message: single
          ? `Your shipment ${trackingLabel} has been delivered.`
          : `Your shipments (${trackingNumbers.join(", ")}) have been delivered.`,
        statusLabel: "Delivered",
      };
    case "CANCELLED":
      return {
        title: single ? "Shipment cancelled" : "Shipments cancelled",
        message: single
          ? `Your shipment ${trackingLabel} was cancelled because the trip ${route.departure} → ${route.destination} was cancelled.`
          : `Your shipments (${trackingNumbers.join(", ")}) were cancelled because the trip ${route.departure} → ${route.destination} was cancelled.`,
        statusLabel: "Cancelled",
      };
  }
}

/** One notification per client; message includes only that client's tracking numbers (B2). */
export async function notifyClientsOnTripShipmentMove(params: {
  tripId: string;
  shipmentIds: string[];
  kind: ClientShipmentMoveKind;
  route: Route;
}): Promise<void> {
  const { shipmentIds, kind, route } = params;
  if (shipmentIds.length === 0) return;

  const shipments = await prisma.shipment.findMany({
    where: { id: { in: shipmentIds } },
    select: {
      id: true,
      trackingNumber: true,
      client: {
        select: {
          userId: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
  });

  const byClientUser = new Map<
    string,
    {
      trackingNumbers: string[];
      shipmentIds: string[];
      name: string;
      email: string | null;
    }
  >();

  for (const shipment of shipments) {
    const userId = shipment.client.userId;
    let entry = byClientUser.get(userId);
    if (!entry) {
      entry = {
        trackingNumbers: [],
        shipmentIds: [],
        name: shipment.client.user.name,
        email: shipment.client.user.email,
      };
      byClientUser.set(userId, entry);
    }
    entry.trackingNumbers.push(shipment.trackingNumber);
    entry.shipmentIds.push(shipment.id);
  }

  for (const [userId, { trackingNumbers, shipmentIds: clientShipmentIds, name, email }] of byClientUser) {
    const { title, message, statusLabel } = buildClientShipmentMoveCopy(kind, trackingNumbers, route);
    const primaryShipmentId = clientShipmentIds[0]!;
    const trackingNumber =
      trackingNumbers.length === 1 ? trackingNumbers[0]! : trackingNumbers.join(", ");

    await notifyClientShipmentUpdate({
      userId,
      shipmentId: primaryShipmentId,
      trackingNumber,
      title,
      message,
      clientName: name,
      clientEmail: email,
      statusLabel,
    });
  }
}