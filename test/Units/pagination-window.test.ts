import { describe, expect, it } from "vitest";
import { getPaginationWindow } from "@/lib/display/pagination-window";

describe("getPaginationWindow (M4 d)", () => {
  it("returns all pages when the set is small", () => {
    expect(getPaginationWindow(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("windows large page counts with ellipses", () => {
    expect(getPaginationWindow(10, 20)).toEqual([
      1,
      "ellipsis",
      9,
      10,
      11,
      "ellipsis",
      20,
    ]);
  });
});