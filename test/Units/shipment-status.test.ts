import { describe, expect, it } from "vitest";
import { parseDateInput, toDateInputValue, toDateTimeLocalValue } from "@/lib/date-input";
import { manualShipmentStatusChoices, resolveShipmentStatus, statusForNewShipment } from "@/lib/domain/shipment-status";

describe("date inputs", () => {
  it("shows a datetime-local value in local time", () => {
    const date = new Date(2025, 10, 25, 21, 33);
    expect(toDateTimeLocalValue(date)).toBe("2025-11-25T21:33");
  });

  it("round-trips a calendar date without using UTC midnight", () => {
    const parsed = parseDateInput("2026-03-13");
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(2);
    expect(parsed?.getDate()).toBe(13);
    expect(toDateInputValue(parsed)).toBe("2026-03-13");
  });
});

describe("shipment status", () => {
  it("only offers cancellation by hand", () => {
    expect(manualShipmentStatusChoices("PENDING")).toEqual(["PENDING", "CANCELLED"]);
    expect(manualShipmentStatusChoices("DELIVERED")).toEqual(["DELIVERED"]);
  });

  it("puts a new shipment in transit when the trip is already moving", () => {
    expect(statusForNewShipment("ONGOING").status).toBe("IN_TRANSIT");
    expect(statusForNewShipment("PLANNED").status).toBe("ASSIGNED");
    expect(statusForNewShipment("COMPLETED").error).toBeTruthy();
  });

  it("refuses a jump from pending to delivered", () => {
    const result = resolveShipmentStatus({
      currentStatus: "PENDING",
      requestedStatus: "DELIVERED",
      nextTripStatus: null,
    });
    expect(result.error).toMatch(/Cannot change status/);
  });

  it("assigns a pending shipment when it is placed on a planned trip", () => {
    expect(
      resolveShipmentStatus({
        currentStatus: "PENDING",
        requestedStatus: "PENDING",
        nextTripStatus: "PLANNED",
      }).status
    ).toBe("ASSIGNED");
  });

  it("marks a pending shipment in transit when the trip is already ongoing", () => {
    expect(
      resolveShipmentStatus({
        currentStatus: "PENDING",
        requestedStatus: "PENDING",
        nextTripStatus: "ONGOING",
      }).status
    ).toBe("IN_TRANSIT");
  });
});
