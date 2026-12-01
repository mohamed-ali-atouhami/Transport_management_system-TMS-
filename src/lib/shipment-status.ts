export const SHIPMENT_STATUSES = ["PENDING", "ASSIGNED", "IN_TRANSIT", "DELIVERED", "CANCELLED"] as const;

export type ShipmentStatusName = (typeof SHIPMENT_STATUSES)[number];

export const SHIPMENT_STATUS_TRANSITIONS: Record<ShipmentStatusName, ShipmentStatusName[]> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_TRANSIT", "CANCELLED"],
  IN_TRANSIT: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransitionShipmentStatus(from: string, to: string): boolean {
  if (from === to) return true;
  const allowed = SHIPMENT_STATUS_TRANSITIONS[from as ShipmentStatusName];
  return !!allowed?.includes(to as ShipmentStatusName);
}

/** Statuses an admin may pick by hand. Trip assignment sets Assigned and In Transit. */
export function manualShipmentStatusChoices(current: string | undefined): ShipmentStatusName[] {
  if (!current || !(current in SHIPMENT_STATUS_TRANSITIONS)) return ["PENDING"];
  const from = current as ShipmentStatusName;
  return SHIPMENT_STATUS_TRANSITIONS[from].includes("CANCELLED") ? [from, "CANCELLED"] : [from];
}

export function statusForNewShipment(tripStatus: string | null): { status: ShipmentStatusName; error?: string } {
  if (!tripStatus) return { status: "PENDING" };
  if (tripStatus === "COMPLETED" || tripStatus === "CANCELLED") {
    return {
      status: "PENDING",
      error: "This trip is already finished, so a shipment cannot be added to it",
    };
  }
  if (tripStatus === "ONGOING") return { status: "IN_TRANSIT" };
  return { status: "ASSIGNED" };
}

/**
 * Status stored when a shipment is edited.
 * Attaching a planned trip assigns the shipment. Attaching an ongoing trip puts it in transit,
 * because an "assigned" shipment on a moving trip is skipped when the trip is completed.
 */
export function resolveShipmentStatus(input: {
  currentStatus: string;
  requestedStatus: string;
  nextTripStatus: string | null;
}): { status: ShipmentStatusName; error?: string } {
  const requested = (
    input.requestedStatus in SHIPMENT_STATUS_TRANSITIONS ? input.requestedStatus : input.currentStatus
  ) as ShipmentStatusName;
  let status = requested;

  if (status !== input.currentStatus && !canTransitionShipmentStatus(input.currentStatus, status)) {
    return {
      status,
      error: `Cannot change status from ${input.currentStatus} to ${status}`,
    };
  }

  if (!input.nextTripStatus) {
    if (input.currentStatus === "IN_TRANSIT" || status === "IN_TRANSIT") {
      return {
        status,
        error: "This shipment is already in transit, so it cannot be removed from its trip",
      };
    }
    if (status === "ASSIGNED") return { status: "PENDING" };
    if (status === "DELIVERED") {
      return { status, error: "A delivered shipment has to stay linked to its trip" };
    }
    return { status };
  }

  if (
    (input.nextTripStatus === "COMPLETED" || input.nextTripStatus === "CANCELLED") &&
    (status === "PENDING" || status === "ASSIGNED" || status === "IN_TRANSIT")
  ) {
    return {
      status,
      error: "This trip is already finished, so the shipment cannot be placed on it",
    };
  }

  if (input.nextTripStatus === "PLANNED" && status === "IN_TRANSIT") {
    return { status, error: "Start the trip before marking the shipment in transit" };
  }

  if (input.nextTripStatus === "PLANNED" && status === "DELIVERED") {
    return { status, error: "A shipment on a planned trip cannot be marked delivered" };
  }

  if (input.nextTripStatus === "ONGOING" && (status === "PENDING" || status === "ASSIGNED")) {
    status = "IN_TRANSIT";
  }

  if (input.nextTripStatus === "PLANNED" && status === "PENDING") {
    status = "ASSIGNED";
  }

  return { status };
}
