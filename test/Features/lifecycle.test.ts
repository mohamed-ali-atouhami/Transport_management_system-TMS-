import { beforeAll, describe, expect, it, vi } from "vitest";
import { ensureTestIdentityUsers, TEST_CLERK_IDS } from "../helpers/fixtures";

const { auth, updateUser } = vi.hoisted(() => ({
  auth: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth,
  clerkClient: async () => ({
    users: { updateUser, createUser: vi.fn() },
  }),
}));

import { prisma } from "@/lib/prisma";
import { driverUpdateTripStatus } from "@/lib/actions/driver-actions";
import { updateDriverStatus } from "@/lib/actions/profile-management";
import { assignShipmentToTrip, requestShipment, updateShipment } from "@/lib/actions/shipment-management";
import { createTrip, deleteTrip, updateTripStatus } from "@/lib/actions/trip-management";
import { updateUser as saveUser } from "@/lib/actions/user-management";

const state = { success: false, error: false as const };

function signIn(userId: string, role: "admin" | "driver" | "client") {
  auth.mockResolvedValue({
    userId,
    sessionClaims: { metadata: { role } },
  });
}

describe("operational lifecycle", () => {
  beforeAll(async () => {
    await ensureTestIdentityUsers(prisma);
  });

  it("follows a request from pending through delivery and refuses the illegal steps", async () => {
    const admin = await prisma.user.findUniqueOrThrow({
      where: { id: TEST_CLERK_IDS.admin },
    });
    const client = await prisma.clientProfile.findFirst({
      where: { user: { isActive: true, role: "CLIENT" } },
      include: { user: true },
    });
    const driver = await prisma.driverProfile.findFirst({
      where: { status: "ACTIVE", user: { isActive: true, role: "DRIVER" } },
      include: { user: true },
      orderBy: { createdAt: "asc" },
    });
    const vehicle = await prisma.vehicle.findFirst({ where: { status: "ACTIVE" } });

    expect(admin?.id).toBeTruthy();
    expect(client?.id).toBeTruthy();
    expect(driver?.id).toBeTruthy();
    expect(vehicle?.id).toBeTruthy();

    const createdTripIds: string[] = [];
    const createdShipmentIds: string[] = [];

    try {
      signIn(admin!.id, "admin");
      const backwards = await createTrip(state, {
        driverId: driver!.id,
        vehicleId: vehicle!.id,
        departure: "Rabat",
        destination: "Casa",
        dateStart: new Date("2027-06-10T10:00:00"),
        dateEnd: new Date("2027-06-09T10:00:00"),
      });
      expect(backwards.success).toBe(false);

      signIn(client!.userId, "client");
      const requested = await requestShipment(state, {
        description: "Lifecycle pallets",
        pickupAddress: "Rabat warehouse",
        deliveryAddress: "Casa dock",
      });
      expect(requested.success).toBe(true);

      const shipment = await prisma.shipment.findFirst({
        where: { description: "Lifecycle pallets" },
      });
      expect(shipment?.status).toBe("PENDING");
      expect(Number(shipment?.price)).toBe(0);
      createdShipmentIds.push(shipment!.id);

      signIn(admin!.id, "admin");
      const priced = await updateShipment(state, {
        id: shipment!.id,
        clientId: client!.id,
        trackingNumber: shipment!.trackingNumber,
        description: shipment!.description,
        price: 250,
        pickupAddress: shipment!.pickupAddress,
        deliveryAddress: shipment!.deliveryAddress,
        status: "PENDING",
      });
      expect(priced.success).toBe(true);

      const created = await createTrip(state, {
        driverId: driver!.id,
        vehicleId: vehicle!.id,
        departure: "Rabat",
        destination: "Casa",
        dateStart: new Date("2027-06-10T08:00:00"),
      });
      expect(created.success).toBe(true);
      const tripId = created.tripId as string;
      createdTripIds.push(tripId);

      const assigned = await assignShipmentToTrip(shipment!.id, tripId);
      expect(assigned.success).toBe(true);

      const assignedRow = await prisma.shipment.findUnique({ where: { id: shipment!.id } });
      const assignedTrip = await prisma.trip.findUnique({ where: { id: tripId } });
      expect(assignedRow?.status).toBe("ASSIGNED");
      expect(Number(assignedTrip?.totalCost)).toBe(250);

      const blockedDelete = await deleteTrip(formData(tripId));
      expect(blockedDelete.success).toBe(false);
      expect(await prisma.trip.findUnique({ where: { id: tripId } })).toBeTruthy();

      const blockedDriver = await updateDriverStatus(driver!.id, "INACTIVE");
      expect(blockedDriver.success).toBe(false);
      expect((await prisma.driverProfile.findUnique({ where: { id: driver!.id } }))?.status).toBe("ACTIVE");

      updateUser.mockRejectedValue(new Error("Clerk must not be called"));
      const missingLicense = await saveUser(state, {
        id: "missing-driver",
        name: "Lifecycle Driver",
        username: "lifecycle-driver",
        role: "DRIVER",
        licenseNumber: "   ",
      });
      expect(missingLicense).toEqual({
        success: false,
        error: "A license number is required for a driver.",
      });
      expect(updateUser).not.toHaveBeenCalled();

      signIn(driver!.userId, "driver");
      const started = await driverUpdateTripStatus(tripId, "ONGOING");
      expect(started.success).toBe(true);
      expect((await prisma.shipment.findUnique({ where: { id: shipment!.id } }))?.status).toBe("IN_TRANSIT");

      const finished = await driverUpdateTripStatus(tripId, "COMPLETED");
      expect(finished.success).toBe(true);
      const delivered = await prisma.shipment.findUnique({ where: { id: shipment!.id } });
      const completedTrip = await prisma.trip.findUnique({ where: { id: tripId } });
      expect(delivered?.status).toBe("DELIVERED");
      expect(completedTrip?.dateEnd).toBeTruthy();
      expect(Number(completedTrip?.totalCost)).toBe(250);

      signIn(client!.userId, "client");
      const secondRequest = await requestShipment(state, {
        description: "Lifecycle return",
        pickupAddress: "Casa dock",
        deliveryAddress: "Rabat warehouse",
      });
      expect(secondRequest.success).toBe(true);
      const secondShipment = await prisma.shipment.findFirst({
        where: { description: "Lifecycle return" },
      });
      createdShipmentIds.push(secondShipment!.id);

      signIn(admin!.id, "admin");
      const secondPriced = await updateShipment(state, {
        id: secondShipment!.id,
        clientId: client!.id,
        trackingNumber: secondShipment!.trackingNumber,
        description: secondShipment!.description,
        price: 80,
        pickupAddress: secondShipment!.pickupAddress,
        deliveryAddress: secondShipment!.deliveryAddress,
        status: "PENDING",
      });
      expect(secondPriced.success).toBe(true);

      const secondCreated = await createTrip(state, {
        driverId: driver!.id,
        vehicleId: vehicle!.id,
        departure: "Casa",
        destination: "Rabat",
        dateStart: new Date("2027-07-01T08:00:00"),
      });
      expect(secondCreated.success).toBe(true);
      const secondTripId = secondCreated.tripId as string;
      createdTripIds.push(secondTripId);

      const secondAssigned = await assignShipmentToTrip(secondShipment!.id, secondTripId);
      expect(secondAssigned.success).toBe(true);
      expect(Number((await prisma.trip.findUnique({ where: { id: secondTripId } }))?.totalCost)).toBe(80);

      signIn(driver!.userId, "driver");
      const driverCancel = await driverUpdateTripStatus(secondTripId, "CANCELLED");
      expect(driverCancel.success).toBe(false);

      signIn(admin!.id, "admin");
      const cancelled = await updateTripStatus(secondTripId, "CANCELLED");
      expect(cancelled.success).toBe(true);
      expect((await prisma.shipment.findUnique({ where: { id: secondShipment!.id } }))?.status).toBe("CANCELLED");
      expect(Number((await prisma.trip.findUnique({ where: { id: secondTripId } }))?.totalCost)).toBe(0);
    } finally {
      await prisma.issue.deleteMany({ where: { tripId: { in: createdTripIds } } });
      await prisma.expense.deleteMany({ where: { tripId: { in: createdTripIds } } });
      await prisma.shipment.deleteMany({ where: { id: { in: createdShipmentIds } } });
      await prisma.trip.deleteMany({ where: { id: { in: createdTripIds } } });
      const notifyUserIds = [admin!.id, client!.userId, driver!.userId];
      await prisma.notification.deleteMany({ where: { userId: { in: notifyUserIds } } });
    }
  });
});

function formData(id: string) {
  const data = new FormData();
  data.set("id", id);
  return data;
}
