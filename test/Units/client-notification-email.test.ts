import { describe, expect, it } from "vitest";
import { isDeliverableClientEmail } from "@/lib/domain/client-notification-email";
import { buildShipmentStatusChangeCopy } from "@/lib/domain/shipment-client-notifications";

describe("isDeliverableClientEmail", () => {
  it("accepts real emails and rejects placeholders", () => {
    expect(isDeliverableClientEmail("client@example.com")).toBe(true);
    expect(isDeliverableClientEmail(null)).toBe(false);
    expect(isDeliverableClientEmail("")).toBe(false);
    expect(isDeliverableClientEmail("user@placeholder.local")).toBe(false);
  });
});

describe("buildShipmentStatusChangeCopy", () => {
  it("uses delivered wording", () => {
    const copy = buildShipmentStatusChangeCopy("TRK-1", "DELIVERED");
    expect(copy.title).toMatch(/delivered/i);
    expect(copy.message).toContain("TRK-1");
  });
});