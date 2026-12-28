import { describe, expect, it } from "vitest";
import { capacityExceededMessage } from "@/lib/domain/shipment-capacity";

describe("shipment-capacity", () => {
  it("blocks when total weight exceeds known capacity", () => {
    const message = capacityExceededMessage(
      { capacityWeight: 100, capacityVolume: null },
      [{ weight: 70, volume: null }],
      { weight: 40, volume: null },
    );
    expect(message).toMatch(/weight/i);
  });

  it("allows assignment when capacity is unknown", () => {
    expect(
      capacityExceededMessage({ capacityWeight: null, capacityVolume: null }, [{ weight: 999, volume: null }], {
        weight: 999,
        volume: null,
      }),
    ).toBeNull();
  });
});