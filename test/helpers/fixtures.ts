import type { PrismaClient } from "@prisma/client";

export const TEST_CLERK_IDS = {
  admin: "test-admin",
  driver: "test-driver",
  client: "test-client",
} as const;

/**
 * Ensures Clerk-shaped test users exist in Postgres (M0 fixtures for integration tests).
 */
export async function ensureTestIdentityUsers(prisma: PrismaClient) {
  await prisma.user.upsert({
    where: { id: TEST_CLERK_IDS.admin },
    update: { isActive: true, role: "ADMIN", mustChangePassword: false },
    create: {
      id: TEST_CLERK_IDS.admin,
      name: "Test Admin",
      username: "test-admin",
      password: "clerk_managed",
      role: "ADMIN",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { id: TEST_CLERK_IDS.driver },
    update: { isActive: true, role: "DRIVER", mustChangePassword: false },
    create: {
      id: TEST_CLERK_IDS.driver,
      name: "Test Driver",
      username: "test-driver",
      password: "clerk_managed",
      role: "DRIVER",
      driverProfile: {
        create: {
          licenseNumber: "TEST-LIC-DRIVER",
          status: "ACTIVE",
        },
      },
    },
  });

  const vehicle = await prisma.vehicle.upsert({
    where: { plateNumber: "TEST-PLATE-M0" },
    update: { status: "ACTIVE" },
    create: {
      plateNumber: "TEST-PLATE-M0",
      type: "van",
      brand: "Test",
      model: "M0",
      status: "ACTIVE",
    },
  });

  await prisma.user.upsert({
    where: { id: TEST_CLERK_IDS.client },
    update: { isActive: true, role: "CLIENT", mustChangePassword: false },
    create: {
      id: TEST_CLERK_IDS.client,
      name: "Test Client",
      username: "test-client",
      password: "clerk_managed",
      role: "CLIENT",
      clientProfile: {
        create: {
          companyName: "Test Client Co",
          address: "Test address",
        },
      },
    },
  });

  return { vehicle };
}