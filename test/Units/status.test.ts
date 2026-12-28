import { describe, expect, it } from "vitest";
import {
  formatStatusLabel,
  shipmentStatusIcon,
  statusShadcnVariant,
  statusTailwindClass,
  tripStatusTailwindClass,
} from "@/lib/display/status";
import { formatCurrency, formatDurationMinutes } from "@/lib/display/format";
import { CheckCircle, Clock, Package } from "lucide-react";

describe("status helpers", () => {
  it("formats enum labels for display", () => {
    expect(formatStatusLabel("IN_TRANSIT")).toBe("IN TRANSIT");
    expect(formatStatusLabel("IN_PROGRESS")).toBe("IN PROGRESS");
  });

  it("maps known values to tailwind classes and shadcn variants", () => {
    expect(statusTailwindClass("shipment", "DELIVERED")).toContain("green");
    expect(statusShadcnVariant("trip", "CANCELLED")).toBe("destructive");
    expect(tripStatusTailwindClass("PLANNED")).toBe(statusTailwindClass("trip", "PLANNED"));
  });

  it("falls back for unknown values", () => {
    expect(statusTailwindClass("trip", "UNKNOWN")).toContain("gray");
    expect(statusShadcnVariant("trip", "UNKNOWN")).toBe("default");
  });

  it("resolves shipment status icons", () => {
    expect(shipmentStatusIcon("PENDING")).toBe(Clock);
    expect(shipmentStatusIcon("DELIVERED")).toBe(CheckCircle);
    expect(shipmentStatusIcon("nope")).toBe(Package);
  });
});

describe("format helpers", () => {
  it("formats USD currency", () => {
    expect(formatCurrency(1234.5)).toBe("$1,234.50");
    expect(formatCurrency("99")).toBe("$99.00");
  });

  it("formats duration in minutes", () => {
    expect(formatDurationMinutes(null)).toBe("N/A");
    expect(formatDurationMinutes(45)).toBe("45m");
    expect(formatDurationMinutes(125)).toBe("2h 5m");
  });
});