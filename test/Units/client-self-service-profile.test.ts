import { describe, expect, it } from "vitest";
import { clientSelfServiceProfileSchema } from "@/lib/FormValidationSchema";

describe("clientSelfServiceProfileSchema (M5 d)", () => {
  it("accepts address and contact fields", () => {
    const result = clientSelfServiceProfileSchema.safeParse({
      address: "123 Main St",
      phone: "+1 555 0100",
      email: "client@example.com",
    });
    expect(result.success).toBe(true);
  });

  it("rejects placeholder.local emails", () => {
    const result = clientSelfServiceProfileSchema.safeParse({
      address: "123 Main St",
      email: "user@placeholder.local",
    });
    expect(result.success).toBe(false);
  });

  it("requires address", () => {
    const result = clientSelfServiceProfileSchema.safeParse({
      address: "",
      phone: "555",
    });
    expect(result.success).toBe(false);
  });
});