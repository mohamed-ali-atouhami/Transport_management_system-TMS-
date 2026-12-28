import { describe, expect, it } from "vitest";
import { activeTripOverlapWhere } from "@/lib/domain/trip-rules";

describe("activeTripOverlapWhere", () => {
  it("treats a missing end date as open-ended", () => {
    const start = new Date("2026-06-01T08:00:00.000Z");
    const where = activeTripOverlapWhere(start, null);

    expect(where.status).toEqual({ in: ["PLANNED", "ONGOING"] });
    expect(JSON.stringify(where)).not.toContain('"lte"');
    expect(where.AND).toEqual([
      {
        OR: [{ dateEnd: null }, { dateEnd: { gte: start } }],
      },
    ]);
  });

  it("bounds the search when the new trip has an end date", () => {
    const start = new Date("2026-06-01T08:00:00.000Z");
    const end = new Date("2026-06-02T08:00:00.000Z");
    const where = activeTripOverlapWhere(start, end);

    expect(where.AND).toEqual([
      { dateStart: { lte: end } },
      {
        OR: [{ dateEnd: null }, { dateEnd: { gte: start } }],
      },
    ]);
  });
});
