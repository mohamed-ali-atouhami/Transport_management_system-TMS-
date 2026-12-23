import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  provisionInputFromClerkWebhook,
  roleFromClerkMetadata,
  upsertProvisionedUser,
} from "@/lib/services/user-provisioning";

function stamp() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

describe("user-provisioning (M1 PR5)", () => {
  it("maps Clerk metadata role and defaults to CLIENT", () => {
    expect(roleFromClerkMetadata({ role: "admin" })).toBe("ADMIN");
    expect(roleFromClerkMetadata({ role: "driver" })).toBe("DRIVER");
    expect(roleFromClerkMetadata(null)).toBe("CLIENT");
    expect(roleFromClerkMetadata({ role: "unknown" })).toBe("CLIENT");
  });

  it("does not invent placeholder email from webhook payload", () => {
    const input = provisionInputFromClerkWebhook({
      id: "user_test",
      first_name: "A",
      last_name: "B",
      username: "ab-user",
      email_addresses: [],
      public_metadata: { role: "client" },
    });
    expect(input.email).toBeNull();
    expect(input.name).toBe("A B");
    expect(input.role).toBe("CLIENT");
  });

  it("upsert is idempotent for the same Clerk id", async () => {
    const id = `prov-${stamp()}`;
    const username = `prov-${stamp()}`;

    try {
      const base = {
        id,
        name: "Provision Test",
        email: null as string | null,
        username,
        phone: null as string | null,
        role: "ADMIN" as const,
        isActive: true,
        mustChangePassword: true,
      };

      const first = await upsertProvisionedUser(base);
      expect(first.created).toBe(true);

      const second = await upsertProvisionedUser({
        ...base,
        name: "Provision Test Updated",
      });
      expect(second.created).toBe(false);

      const row = await prisma.user.findUniqueOrThrow({ where: { id } });
      expect(row.name).toBe("Provision Test Updated");
      expect(row.email).toBeNull();
      expect(row.mustChangePassword).toBe(true);
    } finally {
      await prisma.user.deleteMany({ where: { id } });
    }
  });
});