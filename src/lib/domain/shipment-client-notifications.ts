import type { ShipmentStatus } from "@prisma/client";
import { createNotification } from "@/lib/create-notification";
import { isDeliverableClientEmail } from "@/lib/domain/client-notification-email";
import { formatStatusLabel } from "@/lib/display/status";
import { sendShipmentStatusEmail } from "@/lib/email";

export type ClientShipmentNotifyInput = {
  userId: string;
  shipmentId: string;
  trackingNumber: string;
  title: string;
  message: string;
  clientName: string;
  clientEmail: string | null | undefined;
  /** Shown in email body when set (e.g. "In transit"). */
  statusLabel?: string;
};

export function buildShipmentStatusChangeCopy(
  trackingNumber: string,
  toStatus: ShipmentStatus,
): { title: string; message: string; statusLabel: string } {
  const statusLabel = formatStatusLabel(toStatus);

  if (toStatus === "DELIVERED") {
    return {
      title: "Shipment delivered",
      message: `Your shipment ${trackingNumber} has been delivered.`,
      statusLabel,
    };
  }

  if (toStatus === "ASSIGNED") {
    return {
      title: "Shipment assigned",
      message: `Your shipment ${trackingNumber} has been assigned to a trip.`,
      statusLabel,
    };
  }

  if (toStatus === "CANCELLED") {
    return {
      title: "Shipment cancelled",
      message: `Your shipment ${trackingNumber} has been cancelled.`,
      statusLabel,
    };
  }

  return {
    title: "Shipment status updated",
    message: `Your shipment ${trackingNumber} is now ${statusLabel}.`,
    statusLabel,
  };
}

/** In-app notification always; email when the client has a deliverable address. */
export async function notifyClientShipmentUpdate(input: ClientShipmentNotifyInput): Promise<void> {
  const { userId, shipmentId, title, message, clientName, clientEmail, trackingNumber, statusLabel } =
    input;

  await createNotification({
    userId,
    title,
    message,
    type: "SHIPMENT",
    link: `/list/shipments/${shipmentId}`,
  });

  if (!isDeliverableClientEmail(clientEmail)) {
    return;
  }

  try {
    await sendShipmentStatusEmail({
      to: clientEmail,
      name: clientName,
      trackingNumber,
      title,
      message,
      statusLabel,
      shipmentUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/list/shipments/${shipmentId}`,
    });
  } catch (error) {
    console.error("[notifyClientShipmentUpdate] email failed", { userId, shipmentId, error });
  }
}