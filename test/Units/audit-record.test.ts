import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { AUDIT_ACTION, recordAuditEvent } from "@/lib/audit";
import { TEST_CLERK_IDS, ensureTestIdentityUsers } from "../helpers/fixtures";
import type { Actor } from "@/lib/auth/rbac";

function adminActor(): Actor {
  return {
    userId: TEST_CLERK_IDS.admin,
    role: "admin",
    driverProfileId: null,
    clientProfileId: null,
    mustChangePassword: false,
  };
}

beforeEach(async () => {
  await ensureTestIdentityUsers(prisma);
  await prisma.auditEvent.deleteMany({});
});

describe("recordAuditEvent", () => {
  it("persists shipment status change rows", async () => {
    const shipmentId = `shipment-audit-${Date.now()}`;
    await recordAuditEvent({
      actor: adminActor(),
      entityType: "SHIPMENT",
      entityId: shipmentId,
      action: AUDIT_ACTION.STATUS_CHANGE,
      fromValue: "PENDING",
      toValue: "ASSIGNED",
    });

    const rows = await prisma.auditEvent.findMany({
      where: { entityType: "SHIPMENT", entityId: shipmentId },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].toValue).toBe("ASSIGNED");
    expect(rows[0].actorUserId).toBe(TEST_CLERK_IDS.admin);
  });
});