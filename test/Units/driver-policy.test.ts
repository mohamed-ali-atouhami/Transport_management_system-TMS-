import { describe, expect, it } from "vitest";
import {
  DRIVER_ALLOWED_TRIP_TRANSITIONS,
  DRIVER_CANNOT_CANCEL_TRIP_MESSAGE,
  driverCanTransitionTrip,
} from "@/lib/auth/driver-policy";

describe("driver-policy (D3)", () => {
  it("allows start and complete only", () => {
    expect(driverCanTransitionTrip("PLANNED", "ONGOING")).toBe(true);
    expect(driverCanTransitionTrip("ONGOING", "COMPLETED")).toBe(true);
    expect(driverCanTransitionTrip("PLANNED", "COMPLETED")).toBe(false);
    expect(driverCanTransitionTrip("PLANNED", "CANCELLED")).toBe(false);
    expect(driverCanTransitionTrip("ONGOING", "CANCELLED")).toBe(false);
  });

  it("documents cancel message for server responses", () => {
    expect(DRIVER_CANNOT_CANCEL_TRIP_MESSAGE).toMatch(/cannot cancel/i);
    expect(DRIVER_ALLOWED_TRIP_TRANSITIONS.PLANNED).not.toContain("CANCELLED");
  });
});