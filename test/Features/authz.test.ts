import { beforeAll, describe, expect, it, vi } from "vitest";
import { ensureTestIdentityUsers, TEST_CLERK_IDS } from "../helpers/fixtures";
import { prisma } from "@/lib/prisma";
import { AuthError, getActor } from "@/lib/auth/rbac";
import { getUnreadCount } from "@/lib/actions/notification-management";

const { auth } = vi.hoisted(() => ({
  auth: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth,
}));

function signIn(userId: string, role: "admin" | "driver" | "client") {
  auth.mockResolvedValue({
    userId,
    sessionClaims: { metadata: { role } },
  });
}

describe("authorization (M1 PR1 fail-closed)", () => {
  beforeAll(async () => {
    await ensureTestIdentityUsers(prisma);
  });

  it("getActor rejects a Clerk session with no Postgres row", async () => {
    signIn("ghost-no-row", "admin");
    await expect(getActor()).rejects.toBeInstanceOf(AuthError);
    await expect(getActor()).rejects.toMatchObject({ code: "NO_ACCOUNT" });
  });

  it("getActor rejects deactivated users", async () => {
    const deactivatedId = "test-deactivated-m1";
    await prisma.user.upsert({
      where: { id: deactivatedId },
      update: { isActive: false, role: "CLIENT" },
      create: {
        id: deactivatedId,
        name: "Deactivated",
        username: "deactivated-m1",
        password: "clerk_managed",
        role: "CLIENT",
        isActive: false,
      },
    });
    signIn(deactivatedId, "client");
    await expect(getActor()).rejects.toMatchObject({ code: "DEACTIVATED" });
  });

  it("getActor rejects Clerk vs Postgres role mismatch", async () => {
    signIn(TEST_CLERK_IDS.client, "admin");
    await expect(getActor()).rejects.toMatchObject({ code: "ROLE_MISMATCH" });
  });

  it("getActor resolves profile ids for driver and client fixtures", async () => {
    signIn(TEST_CLERK_IDS.driver, "driver");
    const driverActor = await getActor();
    expect(driverActor.role).toBe("driver");
    expect(driverActor.driverProfileId).toBeTruthy();

    signIn(TEST_CLERK_IDS.client, "client");
    const clientActor = await getActor();
    expect(clientActor.clientProfileId).toBeTruthy();
  });

  it("getActor rejects users who must change password", async () => {
    const flaggedId = "test-must-change-m1";
    await prisma.user.upsert({
      where: { id: flaggedId },
      update: { mustChangePassword: true, isActive: true, role: "CLIENT" },
      create: {
        id: flaggedId,
        name: "Must Change",
        username: "must-change-m1",
        password: "clerk_managed",
        role: "CLIENT",
        isActive: true,
        mustChangePassword: true,
      },
    });
    signIn(flaggedId, "client");
    await expect(getActor()).rejects.toMatchObject({
      code: "MUST_CHANGE_PASSWORD",
    });
  });

  it("notification actions reject deactivated users", async () => {
    const deactivatedId = "test-deactivated-notify";
    await prisma.user.upsert({
      where: { id: deactivatedId },
      update: { isActive: false, role: "ADMIN" },
      create: {
        id: deactivatedId,
        name: "Deactivated Admin",
        username: "deactivated-notify",
        password: "clerk_managed",
        role: "ADMIN",
        isActive: false,
      },
    });
    signIn(deactivatedId, "admin");
    const result = await getUnreadCount();
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/deactivated/i);
  });

  it("notification actions reject users who must change password", async () => {
    const flaggedId = "test-must-change-notify";
    await prisma.user.upsert({
      where: { id: flaggedId },
      update: { mustChangePassword: true, isActive: true, role: "ADMIN" },
      create: {
        id: flaggedId,
        name: "Must Change Admin",
        username: "must-change-notify",
        password: "clerk_managed",
        role: "ADMIN",
        isActive: true,
        mustChangePassword: true,
      },
    });
    signIn(flaggedId, "admin");
    const result = await getUnreadCount();
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/change your password/i);
  });
});