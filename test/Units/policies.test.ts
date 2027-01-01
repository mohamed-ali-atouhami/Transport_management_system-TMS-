import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/rbac";
import {
  canViewClientProfile,
  canViewDriverProfile,
  canViewIssue,
  canViewShipment,
  canViewTrip,
} from "@/lib/auth/policies";

function actor(partial: Partial<Actor> & Pick<Actor, "role">): Actor {
  return {
    userId: "u1",
    driverProfileId: null,
    clientProfileId: null,
    mustChangePassword: false,
    ...partial,
  };
}

describe("policies (M1 PR1)", () => {
  const trip = {
    driverId: "drv-1",
    shipments: [{ clientId: "cli-1" }, { clientId: "cli-2" }],
  };

  it("canViewTrip denies by default for unknown-shaped roles via client without profile", () => {
    expect(canViewTrip(actor({ role: "client", clientProfileId: null }), trip)).toBe(false);
  });

  it("canViewTrip allows admin; driver own trip; client with shipment", () => {
    expect(canViewTrip(actor({ role: "admin" }), trip)).toBe(true);
    expect(canViewTrip(actor({ role: "driver", driverProfileId: "drv-1" }), trip)).toBe(true);
    expect(canViewTrip(actor({ role: "driver", driverProfileId: "other" }), trip)).toBe(false);
    expect(canViewTrip(actor({ role: "client", clientProfileId: "cli-2" }), trip)).toBe(true);
    expect(canViewTrip(actor({ role: "client", clientProfileId: "cli-9" }), trip)).toBe(false);
  });

  it("canViewShipment respects role and ownership", () => {
    const shipment = { clientId: "cli-1", trip: { driverId: "drv-1" } };
    expect(canViewShipment(actor({ role: "admin" }), shipment)).toBe(true);
    expect(canViewShipment(actor({ role: "client", clientProfileId: "cli-1" }), shipment)).toBe(true);
    expect(canViewShipment(actor({ role: "client", clientProfileId: "cli-2" }), shipment)).toBe(false);
    expect(canViewShipment(actor({ role: "driver", driverProfileId: "drv-1" }), shipment)).toBe(true);
    expect(
      canViewShipment(actor({ role: "driver", driverProfileId: "drv-1" }), {
        clientId: "cli-1",
        trip: null,
      }),
    ).toBe(false);
  });

  it("canViewIssue allows admin and owning driver only", () => {
    const issue = { driverId: "drv-1" };
    expect(canViewIssue(actor({ role: "admin" }), issue)).toBe(true);
    expect(canViewIssue(actor({ role: "driver", driverProfileId: "drv-1" }), issue)).toBe(true);
    expect(canViewIssue(actor({ role: "driver", driverProfileId: "drv-2" }), issue)).toBe(false);
    expect(canViewIssue(actor({ role: "client" }), issue)).toBe(false);
  });

  it("canViewDriverProfile and canViewClientProfile default deny", () => {
    expect(canViewDriverProfile(actor({ role: "client" }), "drv-1")).toBe(false);
    expect(canViewDriverProfile(actor({ role: "driver", driverProfileId: "drv-1" }), "drv-1")).toBe(
      true,
    );
    expect(canViewClientProfile(actor({ role: "driver" }), "cli-1")).toBe(false);
    expect(canViewClientProfile(actor({ role: "client", clientProfileId: "cli-1" }), "cli-1")).toBe(
      true,
    );
  });
});