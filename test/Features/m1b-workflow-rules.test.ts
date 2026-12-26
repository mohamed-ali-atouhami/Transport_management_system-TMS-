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
import { createTrip, updateTrip } from "@/lib/actions/trip-management";
import { assignShipmentToTrip, updateShipment } from "@/lib/actions/shipment-management";
import { updateIssueStatus } from "@/lib/actions/issue-management";

const state = { success: false, error: false as const };

function stamp() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

beforeEach(async () => {
  await ensureTestIdentityUsers(prisma);
  auth.mockResolvedValue({
    userId: TEST_CLERK_IDS.admin,
    sessionClaims: { metadata: { role: "admin" } },
  });
});

describe("M1b workflow rules (PR e)", () => {
  it("createTrip rejects an inactive driver user", async () => {
    const id = stamp();
    const driverUserId = `test-inactive-driver-${id}`;
    let vehicleId = "";

    try {
      await prisma.user.create({
        data: {
          id: driverUserId,
          name: "Inactive Driver",
          username: `inactive-${id}`,
          password: "clerk_managed",
          role: "DRIVER",
          isActive: false,
        },
      });
      const driver = await prisma.driverProfile.create({
        data: {
          userId: driverUserId,
          licenseNumber: `IN-${id}`,
          status: "ACTIVE",
        },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `INV-${id}`.slice(0, 20),
          type: "Van",
          brand: "T",
          model: "T",
          status: "ACTIVE",
        },
      });
      vehicleId = vehicle.id;

      const result = await createTrip(state, {
        driverId: driver.id,
        vehicleId: vehicle.id,
        departure: "A",
        destination: "B",
        dateStart: new Date("2026-10-01T08:00:00.000Z"),
        dateEnd: null,
      });
      expect(result.success).toBe(false);
      expect(String(result.error)).toMatch(/inactive/i);
    } finally {
      await prisma.trip.deleteMany({ where: { driver: { userId: driverUserId } } });
      await prisma.driverProfile.deleteMany({ where: { userId: driverUserId } });
      await prisma.user.deleteMany({ where: { id: driverUserId } });
      if (vehicleId) await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }
  });

  it("updateTrip on a completed trip allows notes only", async () => {
    const id = stamp();
    const driverUserId = `test-finished-driver-${id}`;
    let vehicleId = "";
    let tripId = "";

    try {
      await prisma.user.create({
        data: {
          id: driverUserId,
          name: "Finished Driver",
          username: `fin-${id}`,
          password: "clerk_managed",
          role: "DRIVER",
        },
      });
      const driver = await prisma.driverProfile.create({
        data: {
          userId: driverUserId,
          licenseNumber: `FN-${id}`,
          status: "ACTIVE",
        },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `FIN-${id}`.slice(0, 20),
          type: "Van",
          brand: "T",
          model: "T",
          status: "ACTIVE",
        },
      });
      vehicleId = vehicle.id;
      const trip = await prisma.trip.create({
        data: {
          driverId: driver.id,
          vehicleId: vehicle.id,
          departure: "Old Dep",
          destination: "Old Dest",
          dateStart: new Date("2026-08-01T08:00:00.000Z"),
          dateEnd: new Date("2026-08-01T18:00:00.000Z"),
          status: "COMPLETED",
          totalCost: 0,
          notes: "Before",
        },
      });
      tripId = trip.id;

      const blocked = await updateTrip(state, {
        id: tripId,
        driverId: driver.id,
        vehicleId: vehicle.id,
        departure: "New Dep",
        destination: "Old Dest",
        dateStart: trip.dateStart,
        dateEnd: trip.dateEnd,
        notes: "Before",
      });
      expect(blocked.success).toBe(false);
      expect(String(blocked.error)).toMatch(/notes/i);

      const ok = await updateTrip(state, {
        id: tripId,
        driverId: driver.id,
        vehicleId: vehicle.id,
        departure: "Old Dep",
        destination: "Old Dest",
        dateStart: trip.dateStart,
        dateEnd: trip.dateEnd,
        notes: "After note",
      });
      expect(ok.success).toBe(true);
      const updated = await prisma.trip.findUniqueOrThrow({ where: { id: tripId } });
      expect(updated.notes).toBe("After note");
      expect(updated.departure).toBe("Old Dep");
    } finally {
      await prisma.trip.deleteMany({ where: { id: tripId } });
      await prisma.driverProfile.deleteMany({ where: { userId: driverUserId } });
      await prisma.user.deleteMany({ where: { id: driverUserId } });
      if (vehicleId) await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }
  });

  it("assignShipmentToTrip enforces vehicle weight capacity", async () => {
    const id = stamp();
    const clientUserId = `test-cap-client-${id}`;
    const driverUserId = `test-cap-driver-${id}`;
    let vehicleId = "";
    let tripId = "";
    let shipmentPendingId = "";
    let shipmentOnTripId = "";

    try {
      await prisma.user.create({
        data: {
          id: clientUserId,
          name: "Cap Client",
          username: `capc-${id}`,
          password: "clerk_managed",
          role: "CLIENT",
        },
      });
      const client = await prisma.clientProfile.create({
        data: {
          userId: clientUserId,
          companyName: "Cap Co",
          address: "1 St",
        },
      });
      await prisma.user.create({
        data: {
          id: driverUserId,
          name: "Cap Driver",
          username: `capd-${id}`,
          password: "clerk_managed",
          role: "DRIVER",
        },
      });
      const driver = await prisma.driverProfile.create({
        data: {
          userId: driverUserId,
          licenseNumber: `CP-${id}`,
          status: "ACTIVE",
        },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `CAP-${id}`.slice(0, 20),
          type: "Van",
          brand: "T",
          model: "T",
          status: "ACTIVE",
          capacityWeight: 100,
        },
      });
      vehicleId = vehicle.id;
      const trip = await prisma.trip.create({
        data: {
          driverId: driver.id,
          vehicleId: vehicle.id,
          departure: "A",
          destination: "B",
          dateStart: new Date("2026-09-01T08:00:00.000Z"),
          status: "PLANNED",
          totalCost: 0,
        },
      });
      tripId = trip.id;
      const onTrip = await prisma.shipment.create({
        data: {
          clientId: client.id,
          tripId: trip.id,
          trackingNumber: `CAP-ON-${id}`,
          description: "Heavy",
          price: 1,
          pickupAddress: "P",
          deliveryAddress: "D",
          status: "ASSIGNED",
          weight: 70,
        },
      });
      shipmentOnTripId = onTrip.id;
      const pending = await prisma.shipment.create({
        data: {
          clientId: client.id,
          trackingNumber: `CAP-PEN-${id}`,
          description: "Too heavy",
          price: 1,
          pickupAddress: "P",
          deliveryAddress: "D",
          status: "PENDING",
          weight: 40,
        },
      });
      shipmentPendingId = pending.id;

      const result = await assignShipmentToTrip(pending.id, trip.id);
      expect(result.success).toBe(false);
      expect(String(result.error)).toMatch(/weight/i);
    } finally {
      await prisma.shipment.deleteMany({
        where: { id: { in: [shipmentPendingId, shipmentOnTripId].filter(Boolean) } },
      });
      await prisma.trip.deleteMany({ where: { id: tripId } });
      await prisma.clientProfile.deleteMany({ where: { userId: clientUserId } });
      await prisma.driverProfile.deleteMany({ where: { userId: driverUserId } });
      await prisma.user.deleteMany({ where: { id: { in: [clientUserId, driverUserId] } } });
      if (vehicleId) await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    }
  });

  it("updateShipment blocks client change when not pending", async () => {
    const id = stamp();
    const clientA = `test-cl-a-${id}`;
    const clientB = `test-cl-b-${id}`;

    try {
      await prisma.user.create({
        data: {
          id: clientA,
          name: "Client A",
          username: `cla-${id}`,
          password: "clerk_managed",
          role: "CLIENT",
        },
      });
      await prisma.user.create({
        data: {
          id: clientB,
          name: "Client B",
          username: `clb-${id}`,
          password: "clerk_managed",
          role: "CLIENT",
        },
      });
      const profileA = await prisma.clientProfile.create({
        data: { userId: clientA, companyName: "A", address: "1" },
      });
      const profileB = await prisma.clientProfile.create({
        data: { userId: clientB, companyName: "B", address: "2" },
      });
      const shipment = await prisma.shipment.create({
        data: {
          clientId: profileA.id,
          trackingNumber: `CL-${id}`,
          description: "X",
          price: 1,
          pickupAddress: "P",
          deliveryAddress: "D",
          status: "ASSIGNED",
        },
      });

      const result = await updateShipment(state, {
        id: shipment.id,
        clientId: profileB.id,
        trackingNumber: shipment.trackingNumber,
        description: shipment.description,
        price: 1,
        pickupAddress: "P",
        deliveryAddress: "D",
        status: "ASSIGNED",
      });
      expect(result.success).toBe(false);
      expect(String(result.error)).toMatch(/pending/i);

      await prisma.shipment.deleteMany({ where: { id: shipment.id } });
    } finally {
      await prisma.clientProfile.deleteMany({ where: { userId: { in: [clientA, clientB] } } });
      await prisma.user.deleteMany({ where: { id: { in: [clientA, clientB] } } });
    }
  });

  it("updateIssueStatus rejects invalid transitions and missing issues", async () => {
    const missing = await updateIssueStatus("nonexistent-issue-id", "CLOSED");
    expect(missing.success).toBe(false);
    expect(String(missing.error)).toMatch(/not found/i);

    const id = stamp();
    const driverUserId = `test-issue-driver-${id}`;
    let issueId = "";

    try {
      await prisma.user.create({
        data: {
          id: driverUserId,
          name: "Issue Driver",
          username: `isd-${id}`,
          password: "clerk_managed",
          role: "DRIVER",
        },
      });
      const driver = await prisma.driverProfile.create({
        data: {
          userId: driverUserId,
          licenseNumber: `IS-${id}`,
          status: "ACTIVE",
        },
      });
      const vehicle = await prisma.vehicle.create({
        data: {
          plateNumber: `ISV-${id}`.slice(0, 20),
          type: "Van",
          brand: "T",
          model: "T",
          status: "ACTIVE",
        },
      });
      const trip = await prisma.trip.create({
        data: {
          driverId: driver.id,
          vehicleId: vehicle.id,
          departure: "A",
          destination: "B",
          dateStart: new Date("2026-07-01T08:00:00.000Z"),
          status: "PLANNED",
          totalCost: 0,
        },
      });
      const issue = await prisma.issue.create({
        data: {
          tripId: trip.id,
          driverId: driver.id,
          type: "DELAY",
          description: "Late",
          severity: "NORMAL",
          status: "CLOSED",
        },
      });
      issueId = issue.id;

      const bad = await updateIssueStatus(issue.id, "IN_PROGRESS");
      expect(bad.success).toBe(false);
      expect(String(bad.error)).toMatch(/Cannot change/i);
    } finally {
      if (issueId) await prisma.issue.deleteMany({ where: { id: issueId } });
      await prisma.trip.deleteMany({ where: { driver: { userId: driverUserId } } });
      await prisma.vehicle.deleteMany({ where: { plateNumber: { contains: id.slice(0, 8) } } });
      await prisma.driverProfile.deleteMany({ where: { userId: driverUserId } });
      await prisma.user.deleteMany({ where: { id: driverUserId } });
    }
  });
});