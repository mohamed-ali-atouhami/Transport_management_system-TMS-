import { beforeEach, describe, expect, it, vi } from "vitest";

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
import { driverUpdateTripStatus } from "@/lib/actions/driver-actions";
import { DRIVER_CANNOT_CANCEL_TRIP_MESSAGE } from "@/lib/auth/driver-policy";

function stamp() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

beforeEach(async () => {
  await ensureTestIdentityUsers(prisma);
});

describe("M1b driver policy (PR f)", () => {
  it("driverUpdateTripStatus rejects CANCELLED with policy message", async () => {
    const id = stamp();
    let tripId = "";
    let vehicleId = "";

    try {
      const driverProfile = await prisma.driverProfile.findFirstOrThrow({
        where: { userId: TEST_CLERK_IDS.driver },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `DP-${id}`.slice(0, 20),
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
          dateStart: new Date("2026-11-01T08:00:00.000Z"),
          status: "PLANNED",
          totalCost: 0,
        },
      });
      tripId = trip.id;

      auth.mockResolvedValue({
        userId: TEST_CLERK_IDS.driver,
        sessionClaims: { metadata: { role: "driver" } },
      });

      const result = await driverUpdateTripStatus(tripId, "CANCELLED");
      expect(result.success).toBe(false);
      expect(result.error).toBe(DRIVER_CANNOT_CANCEL_TRIP_MESSAGE);
      expect((await prisma.trip.findUnique({ where: { id: tripId } }))?.status).toBe("PLANNED");
    } finally {
      if (tripId) await prisma.trip.deleteMany({ where: { id: tripId } });
      if (vehicleId) await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }
  });
});