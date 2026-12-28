import { describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/auth/rbac";
import {
  authErrorClientMessage,
  clientErrorMessage,
  DomainError,
} from "@/lib/safe-action";

describe("safe-action (M1 PR6)", () => {
  it("passes through DomainError messages", () => {
    expect(clientErrorMessage(new DomainError("License required"), "fallback", "x")).toBe(
      "License required",
    );
  });

  it("maps AuthError FORBIDDEN without leaking roles", () => {
    const msg = authErrorClientMessage(
      new AuthError("FORBIDDEN", "internal detail"),
    );
    expect(msg).toBe("You do not have permission to perform this action");
    expect(msg).not.toMatch(/admin|driver/i);
  });

  it("returns fallback for generic errors and logs", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const msg = clientErrorMessage(
      new Error("column users.secret does not exist"),
      "Something went wrong",
      "testAction",
    );
    expect(msg).toBe("Something went wrong");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("returns fallback for Prisma errors", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const msg = clientErrorMessage({ code: "P2002" }, "Could not save", "save");
    expect(msg).toBe("Could not save");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});