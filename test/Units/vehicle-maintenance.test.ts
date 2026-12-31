import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { syncVehicleLastServiceDate } from "@/lib/domain/vehicle-maintenance";

function stamp() {
  return `maint-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

describe("syncVehicleLastServiceDate", () => {
  let vehicleId = "";

  afterEach(async () => {
    if (vehicleId) {
      await prisma.maintenance.deleteMany({ where: { vehicleId } });
      await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
      vehicleId = "";
    }
  });

  it("sets lastServiceDate to the latest maintenance date", async () => {
    const id = stamp();
    const vehicle = await prisma.vehicle.create({
      data: {
        plateNumber: id.slice(0, 20),
        type: "Van",
        brand: "T",
        model: "T",
        status: "ACTIVE",
      },
    });
    vehicleId = vehicle.id;

    const older = new Date("2025-06-01T12:00:00.000Z");
    const newer = new Date("2025-09-15T12:00:00.000Z");

    await prisma.maintenance.create({
      data: {
        vehicleId,
        date: older,
        cost: 100,
        type: "SERVICE",
      },
    });
    await prisma.maintenance.create({
      data: {
        vehicleId,
        date: newer,
        cost: 50,
        type: "INSPECTION",
      },
    });

    await syncVehicleLastServiceDate(vehicleId);

    const updated = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(updated.lastServiceDate?.toISOString()).toBe(newer.toISOString());
  });

  it("clears lastServiceDate when all maintenance rows are removed", async () => {
    const id = stamp();
    const vehicle = await prisma.vehicle.create({
      data: {
        plateNumber: id.slice(0, 20),
        type: "Van",
        brand: "T",
        model: "T",
        status: "ACTIVE",
        lastServiceDate: new Date(),
      },
    });
    vehicleId = vehicle.id;

    await syncVehicleLastServiceDate(vehicleId);

    const updated = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(updated.lastServiceDate).toBeNull();
  });
});