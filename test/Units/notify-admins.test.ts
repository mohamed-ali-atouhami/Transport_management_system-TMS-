import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { TEST_CLERK_IDS, ensureTestIdentityUsers } from "../helpers/fixtures";
import { notifyAdmins } from "@/lib/create-notification";

function stamp() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

beforeEach(async () => {
  await ensureTestIdentityUsers(prisma);
  await prisma.notification.deleteMany({
    where: { title: "M2 notifyAdmins test" },
  });
});

describe("notifyAdmins (M2 c)", () => {
  it("creates one notification per active admin", async () => {
    const id = stamp();
    const extraAdminId = `test-admin-extra-${id}`;

    try {
      await prisma.user.create({
        data: {
          id: extraAdminId,
          name: "Extra Admin",
          username: `extra-admin-${id}`,
          password: "clerk_managed",
          role: "ADMIN",
          isActive: true,
        },
      });

      await notifyAdmins({
        title: "M2 notifyAdmins test",
        message: `fan-out ${id}`,
        type: "SYSTEM",
        link: "/admin",
      });

      const notes = await prisma.notification.findMany({
        where: { title: "M2 notifyAdmins test", message: `fan-out ${id}` },
      });

      const adminIds = new Set(
        (
          await prisma.user.findMany({
            where: { role: "ADMIN", isActive: true },
            select: { id: true },
          })
        ).map((u) => u.id),
      );

      expect(notes.length).toBe(adminIds.size);
      expect(notes.every((n) => adminIds.has(n.userId))).toBe(true);
    } finally {
      await prisma.notification.deleteMany({ where: { userId: extraAdminId } });
      await prisma.user.deleteMany({ where: { id: extraAdminId } });
    }
  });
});