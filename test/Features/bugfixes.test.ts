import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { auth, createUser, updateClerkUser, getUser, updateUserMetadata, deleteClerkUser } =
  vi.hoisted(() => ({
    auth: vi.fn(),
    createUser: vi.fn(),
    updateClerkUser: vi.fn(),
    getUser: vi.fn(),
    updateUserMetadata: vi.fn(),
    deleteClerkUser: vi.fn(),
  }));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth,
  clerkClient: async () => ({
    users: {
      createUser,
      updateUser: updateClerkUser,
      getUser,
      updateUserMetadata,
      deleteUser: deleteClerkUser,
    },
  }),
}));

import { prisma } from "@/lib/prisma";
import { TEST_CLERK_IDS, ensureTestIdentityUsers } from "../helpers/fixtures";
import { assignShipmentToTrip, updateShipmentStatus } from "@/lib/actions/shipment-management";
import { createTrip, getSmartDriverSuggestions, updateTripStatus } from "@/lib/actions/trip-management";
import { driverUpdateTripStatus } from "@/lib/actions/driver-actions";
import {
  adminResetUserPassword,
  deleteUser,
  inviteUser,
  updateUser,
} from "@/lib/actions/user-management";
import { deleteTrip } from "@/lib/actions/trip-management";
import { updateVehicle } from "@/lib/actions/vehicle-management";
import { availableVehicleWhere } from "@/lib/domain/vehicle-availability";

const state = { success: false, error: false as const };

function stamp() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function cleanup(ids: { users?: string[]; vehicles?: string[]; trips?: string[] }) {
  const users = ids.users ?? [];
  const vehicles = ids.vehicles ?? [];
  const trips = ids.trips ?? [];

  if (users.length > 0) {
    await prisma.notification.deleteMany({ where: { userId: { in: users } } });
  }
  if (trips.length > 0 || users.length > 0) {
    await prisma.shipment.deleteMany({
      where: {
        OR: [
          trips.length > 0 ? { tripId: { in: trips } } : { id: "__none__" },
          users.length > 0 ? { client: { userId: { in: users } } } : { id: "__none__" },
        ],
      },
    });
    if (trips.length > 0) {
      await prisma.issue.deleteMany({ where: { tripId: { in: trips } } });
    }
    await prisma.trip.deleteMany({
      where: {
        OR: [
          trips.length > 0 ? { id: { in: trips } } : { id: "__none__" },
          users.length > 0 ? { driver: { userId: { in: users } } } : { id: "__none__" },
        ],
      },
    });
  }
  if (users.length > 0) {
    await prisma.driverProfile.deleteMany({ where: { userId: { in: users } } });
    await prisma.clientProfile.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
  }
  if (vehicles.length > 0) {
    await prisma.vehicle.deleteMany({ where: { id: { in: vehicles } } });
  }
}

beforeAll(async () => {
  await ensureTestIdentityUsers(prisma);
});

beforeEach(() => {
  auth.mockResolvedValue({
    userId: TEST_CLERK_IDS.admin,
    sessionClaims: { metadata: { role: "admin" } },
  });
  createUser.mockReset();
});

describe("shipment workflow", () => {
  it("moves a shipment assigned to an ongoing trip through to delivered and keeps the trip total in sync", async () => {
    const id = stamp();
    const driverUserId = `test-driver-${id}`;
    const clientUserId = `test-client-${id}`;
    let vehicleId = "";
    let tripId = "";

    try {
      await prisma.user.create({
        data: {
          id: driverUserId,
          name: "Test Driver",
          username: `driver-${id}`,
          password: "clerk_managed",
          role: "DRIVER",
        },
      });
      const driver = await prisma.driverProfile.create({
        data: {
          userId: driverUserId,
          licenseNumber: `LIC-${id}`,
          status: "ACTIVE",
        },
      });
      await prisma.user.create({
        data: {
          id: clientUserId,
          name: "Test Client",
          username: `client-${id}`,
          password: "clerk_managed",
          role: "CLIENT",
        },
      });
      const client = await prisma.clientProfile.create({
        data: {
          userId: clientUserId,
          companyName: `Company ${id}`,
          address: "1 Test Street",
        },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `TST-${id}`.slice(0, 20),
          type: "Truck",
          brand: "Test",
          model: "T",
          status: "ACTIVE",
        },
      });
      vehicleId = vehicle.id;
      const trip = await prisma.trip.create({
        data: {
          driverId: driver.id,
          vehicleId: vehicle.id,
          departure: "Warehouse",
          destination: "Port",
          dateStart: new Date("2026-05-01T08:00:00.000Z"),
          dateEnd: null,
          status: "ONGOING",
          totalCost: 0,
        },
      });
      tripId = trip.id;
      const shipment = await prisma.shipment.create({
        data: {
          clientId: client.id,
          trackingNumber: `TRK-${id}`,
          description: "Pallets",
          price: 125.5,
          pickupAddress: "Warehouse dock",
          deliveryAddress: "Port gate",
          status: "PENDING",
        },
      });

      const assigned = await assignShipmentToTrip(shipment.id, trip.id);
      expect(assigned.success).toBe(true);

      const inTransit = await prisma.shipment.findUniqueOrThrow({ where: { id: shipment.id } });
      expect(inTransit.status).toBe("IN_TRANSIT");
      expect(inTransit.pickupDate).not.toBeNull();

      const priced = await prisma.trip.findUniqueOrThrow({ where: { id: trip.id } });
      expect(Number(priced.totalCost)).toBe(125.5);

      const completed = await updateTripStatus(trip.id, "COMPLETED");
      expect(completed.success).toBe(true);

      const delivered = await prisma.shipment.findUniqueOrThrow({ where: { id: shipment.id } });
      const finishedTrip = await prisma.trip.findUniqueOrThrow({ where: { id: trip.id } });
      expect(delivered.status).toBe("DELIVERED");
      expect(delivered.deliveryDate).not.toBeNull();
      expect(finishedTrip.status).toBe("COMPLETED");
      expect(finishedTrip.dateEnd).not.toBeNull();
      expect(Number(finishedTrip.totalCost)).toBe(125.5);

      const cancelled = await updateShipmentStatus(shipment.id, "CANCELLED");
      expect(cancelled.success).toBe(false);
    } finally {
      await cleanup({ users: [driverUserId, clientUserId], vehicles: vehicleId ? [vehicleId] : [], trips: tripId ? [tripId] : [] });
    }
  });
});

describe("trip scheduling", () => {
  it("refuses a second assignment when the driver already has an open-ended trip", async () => {
    const id = stamp();
    const driverUserId = `test-driver-${id}`;
    let vehicleId = "";
    let extraVehicleId = "";
    const tripIds: string[] = [];

    try {
      await prisma.user.create({
        data: {
          id: driverUserId,
          name: "Busy Driver",
          username: `busy-${id}`,
          password: "clerk_managed",
          role: "DRIVER",
        },
      });
      const driver = await prisma.driverProfile.create({
        data: {
          userId: driverUserId,
          licenseNumber: `LIC-${id}`,
          status: "ACTIVE",
        },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `AAA-${id}`.slice(0, 20),
          type: "Van",
          brand: "Test",
          model: "A",
          status: "ACTIVE",
        },
      });
      vehicleId = vehicle.id;
      const otherVehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `BBB-${id}`.slice(0, 20),
          type: "Van",
          brand: "Test",
          model: "B",
          status: "ACTIVE",
        },
      });
      extraVehicleId = otherVehicle.id;
      const openTrip = await prisma.trip.create({
        data: {
          driverId: driver.id,
          vehicleId: vehicle.id,
          departure: "City",
          destination: "Depot",
          dateStart: new Date("2026-04-01T08:00:00.000Z"),
          dateEnd: null,
          status: "PLANNED",
        },
      });
      tripIds.push(openTrip.id);

      const blocked = await createTrip(state, {
        driverId: driver.id,
        vehicleId: otherVehicle.id,
        departure: `Later ${id}`,
        destination: "Airport",
        dateStart: new Date("2026-04-10T08:00:00.000Z"),
        dateEnd: new Date("2026-04-11T08:00:00.000Z"),
      });

      expect(blocked.success).toBe(false);
      expect(String(blocked.error)).toContain("already assigned");

      const suggestions = await getSmartDriverSuggestions(new Date("2026-04-10T08:00:00.000Z"), new Date("2026-04-11T08:00:00.000Z"));
      const suggestion = suggestions.find((driverSuggestion) => driverSuggestion.id === driver.id);
      expect(suggestion?.availabilityStatus).toBe("Unavailable");
    } finally {
      await cleanup({
        users: [driverUserId],
        vehicles: [vehicleId, extraVehicleId].filter(Boolean),
        trips: tripIds,
      });
    }
  });
});

describe("M1 PR4 deletion guards", () => {
  it("refuses to delete a client user who has shipments", async () => {
    const id = stamp();
    const clientUserId = `test-del-client-${id}`;
    const fd = new FormData();
    fd.append("id", clientUserId);

    try {
      await prisma.user.create({
        data: {
          id: clientUserId,
          name: "Client Delete Block",
          username: `del-client-${id}`,
          password: "clerk_managed",
          role: "CLIENT",
        },
      });
      const client = await prisma.clientProfile.create({
        data: {
          userId: clientUserId,
          companyName: `Del Co ${id}`,
          address: "1 Test Rd",
        },
      });
      await prisma.shipment.create({
        data: {
          clientId: client.id,
          trackingNumber: `DEL-${id}`,
          description: "Block delete",
          price: 5,
          pickupAddress: "A",
          deliveryAddress: "B",
          status: "PENDING",
        },
      });

      const result = await deleteUser(fd);
      expect(result.success).toBe(false);
      expect(String(result.error)).toMatch(/shipment/i);
      expect(String(result.error)).toMatch(/deactivat/i);
      expect(await prisma.user.findUnique({ where: { id: clientUserId } })).toBeTruthy();
    } finally {
      await cleanup({ users: [clientUserId] });
    }
  });

  it("database RESTRICT blocks deleting a client profile that still has shipments", async () => {
    const id = stamp();
    const clientUserId = `test-restrict-client-${id}`;

    try {
      await prisma.user.create({
        data: {
          id: clientUserId,
          name: "Restrict Client",
          username: `restrict-client-${id}`,
          password: "clerk_managed",
          role: "CLIENT",
        },
      });
      const client = await prisma.clientProfile.create({
        data: {
          userId: clientUserId,
          companyName: `Restrict Co ${id}`,
          address: "1 Test Rd",
        },
      });
      await prisma.shipment.create({
        data: {
          clientId: client.id,
          trackingNumber: `RESTRICT-${id}`,
          description: "FK guard",
          price: 1,
          pickupAddress: "A",
          deliveryAddress: "B",
          status: "PENDING",
        },
      });

      await expect(prisma.clientProfile.delete({ where: { id: client.id } })).rejects.toMatchObject({
        code: "P2003",
      });
    } finally {
      await cleanup({ users: [clientUserId] });
    }
  });

  it("refuses to delete a trip that has reported issues", async () => {
    const id = stamp();
    const driver = await prisma.driverProfile.findUniqueOrThrow({
      where: { userId: TEST_CLERK_IDS.driver },
    });
    const vehicle = await prisma.vehicle.findFirstOrThrow({
      where: { plateNumber: "TEST-PLATE-M0" },
    });
    const trip = await prisma.trip.create({
      data: {
        driverId: driver.id,
        vehicleId: vehicle.id,
        departure: "A",
        destination: "B",
        dateStart: new Date("2028-01-01T08:00:00Z"),
        status: "PLANNED",
      },
    });

    try {
      await prisma.issue.create({
        data: {
          tripId: trip.id,
          driverId: driver.id,
          type: "DELAY",
          description: "Blocked delete test",
        },
      });

      const fd = new FormData();
      fd.append("id", trip.id);
      const result = await deleteTrip(fd);
      expect(result.success).toBe(false);
      expect(String(result.error)).toMatch(/issue/i);
      expect(await prisma.trip.findUnique({ where: { id: trip.id } })).toBeTruthy();
    } finally {
      await cleanup({ trips: [trip.id] });
    }
  });
});

describe("user roles", () => {
  it("refuses to change a client role while shipments still exist", async () => {
    const id = stamp();
    const clientUserId = `test-client-${id}`;

    try {
      await prisma.user.create({
        data: {
          id: clientUserId,
          name: "Shipping Client",
          username: `shipper-${id}`,
          password: "clerk_managed",
          role: "CLIENT",
        },
      });
      const client = await prisma.clientProfile.create({
        data: {
          userId: clientUserId,
          companyName: `Keep ${id}`,
          address: "2 Test Street",
        },
      });
      await prisma.shipment.create({
        data: {
          clientId: client.id,
          trackingNumber: `KEEP-${id}`,
          description: "Do not delete",
          price: 10,
          pickupAddress: "A",
          deliveryAddress: "B",
          status: "PENDING",
        },
      });

      const result = await updateUser(state, {
        id: clientUserId,
        name: "Shipping Client",
        role: "ADMIN",
        email: null,
        username: `shipper-${id}`,
        phone: null,
        image: null,
      });

      expect(result.success).toBe(false);
      expect(String(result.error)).toContain("shipments");

      const stillClient = await prisma.user.findUniqueOrThrow({ where: { id: clientUserId } });
      const stillThere = await prisma.shipment.count({ where: { clientId: client.id } });
      expect(stillClient.role).toBe("CLIENT");
      expect(stillThere).toBe(1);
      expect(createUser).not.toHaveBeenCalled();
    } finally {
      await cleanup({ users: [clientUserId] });
    }
  });

  it("returns one-time password separately when a user is created without an email", async () => {
    createUser.mockResolvedValue({
      id: `clerk-${stamp()}`,
      username: "temp-user",
    });

    const result = await inviteUser({
      name: "Temp User",
      username: `temp-${stamp()}`,
      role: "ADMIN",
    });

    expect(result.success).toBe(true);
    const sentPassword = createUser.mock.calls[0][0].password as string;
    expect(result.oneTimePassword).toBe(sentPassword);
    expect(result.message).not.toContain(sentPassword);
    expect(sentPassword).not.toContain("randpass");

    if (result.userId) {
      const row = await prisma.user.findUniqueOrThrow({ where: { id: result.userId } });
      expect(row.mustChangePassword).toBe(true);
      expect(row.email).toBeNull();
      await prisma.user.deleteMany({ where: { id: result.userId } });
    }
  });

  it("admin reset returns a one-time password and refuses self-reset", async () => {
    const self = await adminResetUserPassword(TEST_CLERK_IDS.admin);
    expect(self.success).toBe(false);
    expect(self.message).toMatch(/your own password/i);

    getUser.mockResolvedValue({
      id: TEST_CLERK_IDS.driver,
      publicMetadata: { role: "driver" },
    });
    updateClerkUser.mockResolvedValue({});
    updateUserMetadata.mockResolvedValue({});

    const result = await adminResetUserPassword(TEST_CLERK_IDS.driver);
    expect(result.success).toBe(true);
    expect(result.oneTimePassword).toBeTruthy();
    expect(result.message).not.toContain(result.oneTimePassword!);
    expect(updateClerkUser).toHaveBeenCalledWith(
      TEST_CLERK_IDS.driver,
      expect.objectContaining({ password: result.oneTimePassword }),
    );

    const row = await prisma.user.findUniqueOrThrow({
      where: { id: TEST_CLERK_IDS.driver },
    });
    expect(row.mustChangePassword).toBe(true);

    await prisma.user.update({
      where: { id: TEST_CLERK_IDS.driver },
      data: { mustChangePassword: false },
    });
  });

  it("deletes from Clerk before Postgres and skips Postgres when Clerk fails", async () => {
    const id = stamp();
    const userId = `test-del-order-${id}`;
    const fd = new FormData();
    fd.append("id", userId);
    const callOrder: string[] = [];

    deleteClerkUser.mockImplementation(async () => {
      callOrder.push("clerk");
      throw new Error("Clerk unavailable");
    });

    try {
      await prisma.user.create({
        data: {
          id: userId,
          name: "Delete Order",
          username: `del-order-${id}`,
          password: "clerk_managed",
          role: "ADMIN",
        },
      });

      const result = await deleteUser(fd);
      expect(result.success).toBe(false);
      expect(String(result.error)).toMatch(/Clerk/i);
      expect(callOrder).toEqual(["clerk"]);
      expect(await prisma.user.findUnique({ where: { id: userId } })).toBeTruthy();
    } finally {
      deleteClerkUser.mockReset();
      await cleanup({ users: [userId] });
    }
  });

  it("removes Postgres row after Clerk delete succeeds", async () => {
    const id = stamp();
    const userId = `test-del-ok-${id}`;
    const fd = new FormData();
    fd.append("id", userId);

    deleteClerkUser.mockResolvedValue({});

    try {
      await prisma.user.create({
        data: {
          id: userId,
          name: "Delete OK",
          username: `del-ok-${id}`,
          password: "clerk_managed",
          role: "ADMIN",
        },
      });

      const result = await deleteUser(fd);
      expect(result.success).toBe(true);
      expect(deleteClerkUser).toHaveBeenCalledWith(userId);
      expect(await prisma.user.findUnique({ where: { id: userId } })).toBeNull();
    } finally {
      deleteClerkUser.mockReset();
    }
  });

  it("blocks a non-admin from inviting users", async () => {
    auth.mockResolvedValue({
      userId: "test-client",
      sessionClaims: { metadata: { role: "client" } },
    });

    const result = await inviteUser({
      name: "Should Fail",
      username: `nope-${stamp()}`,
      role: "ADMIN",
    });

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/permission|not allowed/i);
    expect(createUser).not.toHaveBeenCalled();
  });
});

describe("M1b quick fixes", () => {
  it("B1: editing a vehicle without changing image does not clear the stored URL", async () => {
    const id = stamp();
    const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() || "demo";
    const imageUrl = `https://res.cloudinary.com/${cloud}/image/upload/v1/transport-management/vehicles/van-${id}.jpg`;
    let vehicleId = "";

    try {
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `IMG-${id}`.slice(0, 20),
          type: "Van",
          brand: "Test",
          model: "X",
          status: "ACTIVE",
          image: imageUrl,
          mileage: 100,
        },
      });
      vehicleId = vehicle.id;

      const result = await updateVehicle(state, {
        id: vehicleId,
        plateNumber: vehicle.plateNumber,
        type: vehicle.type,
        brand: vehicle.brand,
        model: "X2",
        status: "ACTIVE",
        image: imageUrl,
        mileage: 100,
      });

      expect(result.success).toBe(true);
      const updated = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
      expect(updated.image).toBe(imageUrl);
      expect(updated.model).toBe("X2");
    } finally {
      if (vehicleId) {
        await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
      }
    }
  });

  it("B5: vehicles on an ongoing trip covering now are not counted as available", async () => {
    const id = stamp();
    const driverUserId = `test-avail-driver-${id}`;
    let vehicleFreeId = "";
    let vehicleBusyId = "";
    let tripId = "";
    const now = new Date();

    try {
      await prisma.user.create({
        data: {
          id: driverUserId,
          name: "Avail Driver",
          username: `avail-${id}`,
          password: "clerk_managed",
          role: "DRIVER",
        },
      });
      const driver = await prisma.driverProfile.create({
        data: {
          userId: driverUserId,
          licenseNumber: `AV-${id}`,
          status: "ACTIVE",
        },
      });
      const free = await prisma.vehicle.create({
        data: {
          plateNumber: `FRE-${id}`.slice(0, 20),
          type: "Van",
          brand: "Test",
          model: "Free",
          status: "ACTIVE",
        },
      });
      vehicleFreeId = free.id;
      const busy = await prisma.vehicle.create({
        data: {
          plateNumber: `BSY-${id}`.slice(0, 20),
          type: "Van",
          brand: "Test",
          model: "Busy",
          status: "ACTIVE",
        },
      });
      vehicleBusyId = busy.id;
      const trip = await prisma.trip.create({
        data: {
          driverId: driver.id,
          vehicleId: busy.id,
          departure: "A",
          destination: "B",
          dateStart: new Date(now.getTime() - 60 * 60 * 1000),
          dateEnd: null,
          status: "ONGOING",
        },
      });
      tripId = trip.id;

      const available = await prisma.vehicle.count({ where: availableVehicleWhere(now) });
      expect(available).toBeGreaterThanOrEqual(1);
      const ids = (
        await prisma.vehicle.findMany({
          where: availableVehicleWhere(now),
          select: { id: true },
        })
      ).map((v) => v.id);
      expect(ids).toContain(vehicleFreeId);
      expect(ids).not.toContain(vehicleBusyId);
    } finally {
      await cleanup({
        users: [driverUserId],
        vehicles: [vehicleFreeId, vehicleBusyId].filter(Boolean),
        trips: tripId ? [tripId] : [],
      });
    }
  });

  it("B2: client receives SHIPMENT notification when driver starts a planned trip", async () => {
    const id = stamp();
    let vehicleId = "";
    let tripId = "";
    const tracking = `TRK-B2-${id}`;

    const driverProfile = await prisma.driverProfile.findFirstOrThrow({
      where: { userId: TEST_CLERK_IDS.driver },
    });
    const clientProfile = await prisma.clientProfile.findFirstOrThrow({
      where: { userId: TEST_CLERK_IDS.client },
    });

    try {
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `B2-${id}`.slice(0, 20),
          type: "Van",
          brand: "Test",
          model: "B2",
          status: "ACTIVE",
        },
      });
      vehicleId = vehicle.id;
      const trip = await prisma.trip.create({
        data: {
          driverId: driverProfile.id,
          vehicleId: vehicle.id,
          departure: "Origin B2",
          destination: "Dest B2",
          dateStart: new Date("2026-09-01T10:00:00.000Z"),
          dateEnd: null,
          status: "PLANNED",
          totalCost: 0,
        },
      });
      tripId = trip.id;
      const shipment = await prisma.shipment.create({
        data: {
          clientId: clientProfile.id,
          tripId: trip.id,
          trackingNumber: tracking,
          description: "Notify test",
          price: 10,
          pickupAddress: "P",
          deliveryAddress: "D",
          status: "ASSIGNED",
        },
      });

      await prisma.notification.deleteMany({ where: { userId: TEST_CLERK_IDS.client } });

      auth.mockResolvedValue({
        userId: TEST_CLERK_IDS.driver,
        sessionClaims: { metadata: { role: "driver" } },
      });

      const result = await driverUpdateTripStatus(trip.id, "ONGOING");
      expect(result.success).toBe(true);

      const note = await prisma.notification.findFirst({
        where: { userId: TEST_CLERK_IDS.client, type: "SHIPMENT" },
        orderBy: { createdAt: "desc" },
      });
      expect(note).toBeTruthy();
      expect(note?.message).toContain(tracking);
      expect(note?.message).toMatch(/in transit/i);

      auth.mockResolvedValue({
        userId: TEST_CLERK_IDS.admin,
        sessionClaims: { metadata: { role: "admin" } },
      });

      await prisma.shipment.deleteMany({ where: { id: shipment.id } });
    } finally {
      await cleanup({ vehicles: vehicleId ? [vehicleId] : [], trips: tripId ? [tripId] : [] });
    }
  });
});
