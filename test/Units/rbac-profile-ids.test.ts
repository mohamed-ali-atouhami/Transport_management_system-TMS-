import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/rbac";

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect }));

import { requireClientProfileId, requireDriverProfileId } from "@/lib/auth/rbac";

function actor(partial: Partial<Actor> & Pick<Actor, "role">): Actor {
  return {
    userId: "u1",
    driverProfileId: null,
    clientProfileId: null,
    mustChangePassword: false,
    ...partial,
  };
}

beforeEach(() => {
  redirect.mockClear();
});

describe("requireDriverProfileId / requireClientProfileId (M2)", () => {
  it("returns profile id when present", () => {
    expect(requireDriverProfileId(actor({ role: "driver", driverProfileId: "d1" }))).toBe("d1");
    expect(requireClientProfileId(actor({ role: "client", clientProfileId: "c1" }))).toBe("c1");
  });

  it("redirects to account-disabled when profile id missing", () => {
    expect(() => requireDriverProfileId(actor({ role: "driver" }))).toThrow(/REDIRECT:\/account-disabled/);
    expect(() => requireClientProfileId(actor({ role: "client" }))).toThrow(/REDIRECT:\/account-disabled/);
    expect(redirect).toHaveBeenCalledWith("/account-disabled");
  });
});