import { describe, expect, it } from "vitest";
import { suggestionDateKey } from "@/lib/domain/trip-wizard-suggestions";

describe("trip-wizard-suggestions", () => {
  it("changes key when start or end dates change", () => {
    const start = new Date("2026-07-01T08:00:00.000Z");
    const end = new Date("2026-07-02T08:00:00.000Z");
    const keyA = suggestionDateKey(start, end);
    const keyB = suggestionDateKey(start, null);
    const keyC = suggestionDateKey(new Date("2026-07-03T08:00:00.000Z"), end);
    expect(keyA).not.toBe(keyB);
    expect(keyA).not.toBe(keyC);
  });

  it("returns empty key without start date", () => {
    expect(suggestionDateKey(undefined, null)).toBe("");
  });
});