import { describe, expect, it } from "vitest";
import {
  canSeeShipmentClientEmail,
  canSeeShipmentPrice,
  canSeeTripFinancials,
} from "@/lib/auth/policies";
import type { Actor } from "@/lib/auth/rbac";

function actor(partial: Partial<Actor> & Pick<Actor, "role">): Actor {
  return {
    userId: "u1",
    driverProfileId: null,
    clientProfileId: null,
    mustChangePassword: false,
    ...partial,
  };
}

describe("policies driver visibility (D4)", () => {
  it("hides shipment price from drivers", () => {
    expect(canSeeShipmentPrice(actor({ role: "admin" }))).toBe(true);
    expect(canSeeShipmentPrice(actor({ role: "client", clientProfileId: "cp" }))).toBe(true);
    expect(canSeeShipmentPrice(actor({ role: "driver", driverProfileId: "dp" }))).toBe(false);
  });

  it("hides client email from drivers", () => {
    expect(canSeeShipmentClientEmail(actor({ role: "admin" }))).toBe(true);
    expect(canSeeShipmentClientEmail(actor({ role: "client", clientProfileId: "cp" }))).toBe(true);
    expect(canSeeShipmentClientEmail(actor({ role: "driver", driverProfileId: "dp" }))).toBe(false);
  });

  it("limits trip financials to admin", () => {
    expect(canSeeTripFinancials(actor({ role: "admin" }))).toBe(true);
    expect(canSeeTripFinancials(actor({ role: "driver", driverProfileId: "dp" }))).toBe(false);
    expect(canSeeTripFinancials(actor({ role: "client", clientProfileId: "cp" }))).toBe(false);
  });
});