import { describe, expect, it } from "vitest";
import { availableVehicleWhere, tripCoveringInstantWhere } from "@/lib/domain/vehicle-availability";

describe("vehicle-availability", () => {
  it("treats planned/ongoing trips that cover an instant as busy", () => {
    const at = new Date("2026-06-15T12:00:00.000Z");
    expect(tripCoveringInstantWhere(at)).toMatchObject({
      status: { in: ["PLANNED", "ONGOING"] },
      dateStart: { lte: at },
    });
  });

  it("available vehicles are active with no busy trip at instant", () => {
    const at = new Date("2026-06-15T12:00:00.000Z");
    expect(availableVehicleWhere(at)).toEqual({
      status: "ACTIVE",
      trips: { none: tripCoveringInstantWhere(at) },
    });
  });
});