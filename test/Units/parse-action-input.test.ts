import { describe, expect, it } from "vitest";
import { entityIdSchema, paginationSchema } from "@/lib/FormValidationSchema";
import { parseActionInput } from "@/lib/parse-action-input";

describe("parse-action-input (M1 PR7)", () => {
  it("rejects empty entity ids", () => {
    const result = parseActionInput(entityIdSchema, "  ");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/required/i);
  });

  it("rejects pagination limit above 100", () => {
    const result = parseActionInput(paginationSchema, { page: 1, limit: 500 });
    expect(result.ok).toBe(false);
  });
});