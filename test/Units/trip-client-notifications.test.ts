import { describe, expect, it } from "vitest";
import { buildClientShipmentMoveCopy } from "@/lib/domain/trip-client-notifications";

const route = { departure: "Casablanca", destination: "Rabat" };

describe("trip-client-notifications", () => {
  it("single shipment in transit mentions only that tracking number", () => {
    const copy = buildClientShipmentMoveCopy("IN_TRANSIT", ["TRK-001"], route);
    expect(copy.title).toMatch(/transit/i);
    expect(copy.message).toContain("TRK-001");
    expect(copy.message).toContain("Casablanca");
    expect(copy.message).not.toContain("TRK-002");
  });

  it("delivered copy uses shipment type wording", () => {
    const copy = buildClientShipmentMoveCopy("DELIVERED", ["TRK-99"], route);
    expect(copy.message).toMatch(/delivered/i);
    expect(copy.message).toContain("TRK-99");
  });

  it("cancelled copy references trip route", () => {
    const copy = buildClientShipmentMoveCopy("CANCELLED", ["A", "B"], route);
    expect(copy.message).toContain("A");
    expect(copy.message).toContain("B");
    expect(copy.message).toContain("cancelled");
  });
});