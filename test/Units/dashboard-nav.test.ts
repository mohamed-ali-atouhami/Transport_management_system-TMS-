import { describe, expect, it } from "vitest";
import { getDashboardBreadcrumbs } from "@/lib/dashboard-nav";

describe("getDashboardBreadcrumbs (M4 b)", () => {
  it("maps role dashboard", () => {
    expect(getDashboardBreadcrumbs("/admin")).toEqual([
      { label: "Dashboard", href: "/admin" },
    ]);
  });

  it("maps list and detail pages", () => {
    expect(getDashboardBreadcrumbs("/list/trips")).toEqual([
      { label: "Trips", href: "/list/trips" },
    ]);
    expect(getDashboardBreadcrumbs("/list/clients/cl_abc")).toEqual([
      { label: "Clients", href: "/list/clients" },
      { label: "Details" },
    ]);
  });
});