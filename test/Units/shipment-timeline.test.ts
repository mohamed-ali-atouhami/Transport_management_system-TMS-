import { describe, expect, it } from "vitest";
import { buildShipmentStatusTimeline } from "@/lib/display/shipment-timeline";

describe("buildShipmentStatusTimeline", () => {
  const legacy = {
    createdAt: new Date("2026-01-01T10:00:00Z"),
    tripDateStart: new Date("2026-01-02T10:00:00Z"),
    pickupDate: null as Date | null,
    deliveryDate: null as Date | null,
  };

  it("uses audit event timestamps when present", () => {
    const assignedAt = new Date("2026-01-03T12:00:00Z");
    const steps = buildShipmentStatusTimeline({
      currentStatus: "ASSIGNED",
      auditEvents: [
        {
          action: "CREATED",
          fromValue: null,
          toValue: "PENDING",
          createdAt: legacy.createdAt,
        },
        {
          action: "STATUS_CHANGE",
          fromValue: "PENDING",
          toValue: "ASSIGNED",
          createdAt: assignedAt,
        },
      ],
      legacy,
    });

    const assigned = steps.find((s) => s.status === "ASSIGNED");
    expect(assigned?.date).toEqual(assignedAt);
    expect(assigned?.completed).toBe(true);

    const pending = steps.find((s) => s.status === "PENDING");
    expect(pending?.date).toEqual(legacy.createdAt);
  });

  it("falls back to legacy dates when no audit events exist", () => {
    const steps = buildShipmentStatusTimeline({
      currentStatus: "ASSIGNED",
      auditEvents: [],
      legacy,
    });

    expect(steps.find((s) => s.status === "ASSIGNED")?.date).toEqual(legacy.tripDateStart);
  });
});