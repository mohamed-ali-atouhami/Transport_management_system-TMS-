import { describe, expect, it } from "vitest";
import { escapeHtml } from "@/lib/escape-html";
import { generateOneTimePassword } from "@/lib/auth/temporary-password";

describe("temporary-password (M1 PR2)", () => {
  it("generateOneTimePassword meets length and charset rules", () => {
    const password = generateOneTimePassword(16);
    expect(password).toHaveLength(16);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[0-9]/);
    expect(password).toMatch(/[!@#$%^&*]/);
    expect(password).not.toContain("randpass");
  });

  it("escapeHtml neutralizes HTML in names", () => {
    expect(escapeHtml(`<img src=x onerror="alert('x')">`)).not.toContain("<img");
    expect(escapeHtml(`O'Brien & Co`)).toBe("O&#39;Brien &amp; Co");
  });
});