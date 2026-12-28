import { beforeEach, describe, expect, it, vi } from "vitest";
import { DRIVER_CANNOT_CANCEL_TRIP_MESSAGE } from "@/lib/auth/driver-policy";
import type { Actor } from "@/lib/auth/rbac";

const { auth } = vi.hoisted(() => ({
  auth: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth,
  clerkClient: async () => ({ users: {} }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { TEST_CLERK_IDS, ensureTestIdentityUsers } from "../helpers/fixtures";
import { transitionTrip } from "@/lib/services/trip-transition";

function stamp() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function adminActor(): Actor {
  return {
    userId: TEST_CLERK_IDS.admin,
    role: "admin",
    driverProfileId: null,
    clientProfileId: null,
    mustChangePassword: false,
  };
}

function driverActor(driverProfileId: string): Actor {
  return {
    userId: TEST_CLERK_IDS.driver,
    role: "driver",
    driverProfileId,
    clientProfileId: null,
    mustChangePassword: false,
  };
}

beforeEach(async () => {
  await ensureTestIdentityUsers(prisma);
});

describe("transitionTrip (M2 b)", () => {
  it("admin can cancel a planned trip and cancels non-delivered shipments", async () => {
    const id = stamp();
    let tripId = "";
    let vehicleId = "";
    let shipmentId = "";

    try {
      const driverProfile = await prisma.driverProfile.findFirstOrThrow({
        where: { userId: TEST_CLERK_IDS.driver },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `TT-${id}`.slice(0, 20),
          type: "Van",
          brand: "T",
          model: "T",
          status: "ACTIVE",
        },
      });
      vehicleId = vehicle.id;
      const trip = await prisma.trip.create({
        data: {
          driverId: driverProfile.id,
          vehicleId: vehicle.id,
          departure: "A",
          destination: "B",
          dateStart: new Date("2026-12-01T08:00:00.000Z"),
          status: "PLANNED",
          totalCost: 50,
        },
      });
      tripId = trip.id;
      const client = await prisma.clientProfile.findFirstOrThrow({
        where: { userId: TEST_CLERK_IDS.client },
      });
      const shipment = await prisma.shipment.create({
        data: {
          clientId: client.id,
          tripId: trip.id,
          trackingNumber: `TR-${id}`.slice(0, 12),
          description: "Cancel test",
          price: 50,
          pickupAddress: "P",
          deliveryAddress: "D",
          status: "ASSIGNED",
        },
      });
      shipmentId = shipment.id;

      const result = await transitionTrip(adminActor(), tripId, "CANCELLED");
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect((await prisma.trip.findUnique({ where: { id: tripId } }))?.status).toBe("CANCELLED");
      expect((await prisma.shipment.findUnique({ where: { id: shipmentId } }))?.status).toBe(
        "CANCELLED",
      );
      expect(Number((await prisma.trip.findUnique({ where: { id: tripId } }))?.totalCost)).toBe(0);
    } finally {
      if (shipmentId) await prisma.shipment.deleteMany({ where: { id: shipmentId } });
      if (tripId) await prisma.trip.deleteMany({ where: { id: tripId } });
      if (vehicleId) await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }
  });

  it("driver cannot cancel", async () => {
    const id = stamp();
    let tripId = "";
    let vehicleId = "";

    try {
      const driverProfile = await prisma.driverProfile.findFirstOrThrow({
        where: { userId: TEST_CLERK_IDS.driver },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `TD-${id}`.slice(0, 20),
          type: "Van",
          brand: "T",
          model: "T",
          status: "ACTIVE",
        },
      });
      vehicleId = vehicle.id;
      const trip = await prisma.trip.create({
        data: {
          driverId: driverProfile.id,
          vehicleId: vehicle.id,
          departure: "A",
          destination: "B",
          dateStart: new Date("2026-12-02T08:00:00.000Z"),
          status: "PLANNED",
          totalCost: 0,
        },
      });
      tripId = trip.id;

      const result = await transitionTrip(driverActor(driverProfile.id), tripId, "CANCELLED");
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error).toBe(DRIVER_CANNOT_CANCEL_TRIP_MESSAGE);
    } finally {
      if (tripId) await prisma.trip.deleteMany({ where: { id: tripId } });
      if (vehicleId) await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }
  });
});