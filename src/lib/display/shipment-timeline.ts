export type ShipmentTimelineStep = {
  status: string;
  label: string;
  date: Date | null;
  completed: boolean;
};

const STATUS_ORDER = ["PENDING", "ASSIGNED", "IN_TRANSIT", "DELIVERED"] as const;

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  ASSIGNED: "Assigned to Trip",
  IN_TRANSIT: "In Transit",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

type AuditEventRow = {
  action: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: Date;
};

/**
 * Build timeline steps from shipment audit events when available; otherwise use legacy fields.
 */
export function buildShipmentStatusTimeline(input: {
  currentStatus: string;
  auditEvents: AuditEventRow[];
  legacy: {
    createdAt: Date;
    tripDateStart: Date | null;
    pickupDate: Date | null;
    deliveryDate: Date | null;
  };
}): ShipmentTimelineStep[] {
  const statusDates = new Map<string, Date>();

  for (const event of input.auditEvents) {
    if (event.action !== "STATUS_CHANGE" && event.action !== "CREATED") continue;
    const status = event.toValue ?? (event.action === "CREATED" ? "PENDING" : null);
    if (!status) continue;
    const existing = statusDates.get(status);
    if (!existing || event.createdAt < existing) {
      statusDates.set(status, event.createdAt);
    }
  }

  const hasAuditTimeline = statusDates.size > 0;

  if (hasAuditTimeline) {
    const steps: ShipmentTimelineStep[] = STATUS_ORDER.map((status) => ({
      status,
      label: STATUS_LABELS[status] ?? status,
      date: statusDates.get(status) ?? null,
      completed: isStatusReached(input.currentStatus, status),
    }));

    if (input.currentStatus === "CANCELLED") {
      steps.push({
        status: "CANCELLED",
        label: STATUS_LABELS.CANCELLED,
        date: statusDates.get("CANCELLED") ?? null,
        completed: true,
      });
    }

    return steps;
  }

  return [
    {
      status: "PENDING",
      label: "Pending",
      date: input.legacy.createdAt,
      completed: ["PENDING", "ASSIGNED", "IN_TRANSIT", "DELIVERED"].includes(input.currentStatus),
    },
    {
      status: "ASSIGNED",
      label: "Assigned to Trip",
      date: input.legacy.tripDateStart,
      completed: ["ASSIGNED", "IN_TRANSIT", "DELIVERED"].includes(input.currentStatus),
    },
    {
      status: "IN_TRANSIT",
      label: "In Transit",
      date: input.legacy.pickupDate,
      completed: ["IN_TRANSIT", "DELIVERED"].includes(input.currentStatus),
    },
    {
      status: "DELIVERED",
      label: "Delivered",
      date: input.legacy.deliveryDate,
      completed: input.currentStatus === "DELIVERED",
    },
  ];
}

function isStatusReached(current: string, step: string): boolean {
  if (current === "CANCELLED") {
    return step === "PENDING" || step === "CANCELLED";
  }
  const order = [...STATUS_ORDER];
  const currentIdx = order.indexOf(current as (typeof STATUS_ORDER)[number]);
  const stepIdx = order.indexOf(step as (typeof STATUS_ORDER)[number]);
  if (currentIdx === -1 || stepIdx === -1) return false;
  return currentIdx >= stepIdx;
}