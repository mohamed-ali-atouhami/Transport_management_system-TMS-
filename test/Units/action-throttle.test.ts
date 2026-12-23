import { beforeEach, describe, expect, it, vi } from "vitest";

const { count } = vi.hoisted(() => ({
  count: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    shipment: { count },
    issue: { count },
  },
}));

import { issueReportThrottleMessage, shipmentRequestThrottleMessage } from "@/lib/action-throttle";

describe("action-throttle (M1 PR7)", () => {
  beforeEach(() => {
    count.mockReset();
  });

  it("blocks shipment requests when hourly count exceeds limit", async () => {
    count.mockResolvedValue(20);
    const msg = await shipmentRequestThrottleMessage("client-prof-1");
    expect(msg).toMatch(/too many shipment/i);
  });

  it("allows shipment requests under the limit", async () => {
    count.mockResolvedValue(2);
    expect(await shipmentRequestThrottleMessage("client-prof-1")).toBeNull();
  });

  it("blocks issue reports when hourly count exceeds limit", async () => {
    count.mockResolvedValue(15);
    const msg = await issueReportThrottleMessage("driver-prof-1");
    expect(msg).toMatch(/too many issue/i);
  });
});