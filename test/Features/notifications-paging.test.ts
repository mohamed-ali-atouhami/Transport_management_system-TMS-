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
import { getNotifications } from "@/lib/actions/notification-management";
import { TEST_CLERK_IDS, ensureTestIdentityUsers } from "../helpers/fixtures";
import { NOTIFICATIONS_PER_PAGE } from "@/lib/settings";

beforeEach(async () => {
  await ensureTestIdentityUsers(prisma);
  auth.mockResolvedValue({
    userId: TEST_CLERK_IDS.admin,
    sessionClaims: { metadata: { role: "admin" } },
  });
});

describe("notifications paging (B4)", () => {
  it("returns distinct pages and total count", async () => {
    const prefix = `b4-${Date.now()}`;
    const totalToCreate = NOTIFICATIONS_PER_PAGE + 3;

    const createdIds: string[] = [];
    try {
      for (let i = 0; i < totalToCreate; i++) {
        const row = await prisma.notification.create({
          data: {
            userId: TEST_CLERK_IDS.admin,
            title: `${prefix} ${i}`,
            message: `Message ${i}`,
            type: "GENERAL",
            status: "UNREAD",
          },
        });
        createdIds.push(row.id);
      }

      const page1 = await getNotifications({ page: 1, limit: NOTIFICATIONS_PER_PAGE });
      expect(page1.success).toBe(true);
      expect(page1.total).toBeGreaterThanOrEqual(totalToCreate);
      expect(page1.data?.length).toBe(NOTIFICATIONS_PER_PAGE);

      const page2 = await getNotifications({ page: 2, limit: NOTIFICATIONS_PER_PAGE });
      expect(page2.success).toBe(true);
      expect(page2.data?.length).toBeGreaterThanOrEqual(3);

      const page1Ids = new Set(page1.data?.map((n) => n.id));
      const overlap = page2.data?.filter((n) => page1Ids.has(n.id)) ?? [];
      expect(overlap.length).toBe(0);
    } finally {
      if (createdIds.length > 0) {
        await prisma.notification.deleteMany({ where: { id: { in: createdIds } } });
      }
    }
  });
});