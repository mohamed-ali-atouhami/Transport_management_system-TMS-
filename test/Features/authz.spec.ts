import { expect, test } from "@playwright/test";

test.describe("wrong-role proxy redirects (anonymous smoke baseline)", () => {
  test("anonymous admin URL redirects to sign-in", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe.skip("signed-in role routing (D12 — enable when Clerk test users + secrets are configured)", () => {
  test("client cannot open admin", async () => {
    // Implemented with @clerk/testing in a follow-up once CLERK_* secrets exist in CI.
  });
});