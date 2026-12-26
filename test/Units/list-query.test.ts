import { describe, expect, it } from "vitest";
import { clampedListPage, hrefIfPagePastEnd, listPage, oneOf, sortDirection } from "@/lib/list-query";

describe("list query params", () => {
  it("rejects page numbers that would make Prisma skip a negative or empty window", () => {
    expect(listPage(undefined)).toBe(1);
    expect(listPage("2")).toBe(2);
    expect(listPage("2.9")).toBe(2);
    expect(listPage("0")).toBe(1);
    expect(listPage("-3")).toBe(1);
    expect(listPage("nope")).toBe(1);
  });

  it("only lets asc through as an ascending sort", () => {
    expect(sortDirection("asc")).toBe("asc");
    expect(sortDirection("desc")).toBe("desc");
    expect(sortDirection("DROP")).toBe("desc");
    expect(sortDirection(undefined)).toBe("desc");
  });

  it("drops filter values that are not a real status", () => {
    expect(oneOf("ONGOING", ["PLANNED", "ONGOING"] as const)).toBe("ONGOING");
    expect(oneOf("ALL", ["PLANNED", "ONGOING"] as const)).toBeUndefined();
    expect(oneOf("nope", ["PLANNED", "ONGOING"] as const)).toBeUndefined();
  });

  it("points a page past the last row back to the last page that has rows", () => {
    expect(clampedListPage(3, 6, 5)).toBe(2);
    expect(clampedListPage(2, 6, 5)).toBeNull();
    expect(clampedListPage(4, 0, 5)).toBeNull();
  });

  it("hrefIfPagePastEnd matches list redirect behavior for client routes", () => {
    const q = new URLSearchParams("page=99");
    expect(hrefIfPagePastEnd("/notifications", q, 99, 25, 20)).toBe("/notifications?page=2");
    expect(hrefIfPagePastEnd("/notifications", q, 2, 25, 20)).toBeNull();
  });
});
