import type { LucideIcon } from "lucide-react";
import {
  CheckCircle,
  Clock,
  Package,
  Truck,
  XCircle,
} from "lucide-react";

export type ShadcnBadgeVariant = "default" | "secondary" | "destructive" | "outline";

export type StatusDomain =
  | "trip"
  | "shipment"
  | "vehicle"
  | "driver"
  | "issue"
  | "priority"
  | "issue-severity"
  | "maintenance-type";

const GRAY = "bg-gray-100 text-gray-800 border-gray-200";
const BLUE = "bg-blue-100 text-blue-800 border-blue-200";
const YELLOW = "bg-yellow-100 text-yellow-800 border-yellow-200";
const GREEN = "bg-green-100 text-green-800 border-green-200";
const RED = "bg-red-100 text-red-800 border-red-200";
const ORANGE = "bg-orange-100 text-orange-800 border-orange-200";

const TAILWIND_CLASSES: Record<StatusDomain, Record<string, string>> = {
  trip: {
    PLANNED: BLUE,
    ONGOING: YELLOW,
    COMPLETED: GREEN,
    CANCELLED: RED,
  },
  shipment: {
    PENDING: GRAY,
    ASSIGNED: BLUE,
    IN_TRANSIT: YELLOW,
    DELIVERED: GREEN,
    CANCELLED: RED,
  },
  vehicle: {
    ACTIVE: GREEN,
    IN_MAINTENANCE: YELLOW,
    INACTIVE: GRAY,
  },
  driver: {
    ACTIVE: GREEN,
    INACTIVE: GRAY,
    SUSPENDED: RED,
  },
  issue: {
    OPEN: RED,
    IN_PROGRESS: BLUE,
    RESOLVED: GREEN,
    CLOSED: GRAY,
  },
  priority: {
    LOW: GRAY,
    NORMAL: BLUE,
    HIGH: ORANGE,
    URGENT: RED,
  },
  "issue-severity": {
    LOW: GRAY,
    NORMAL: BLUE,
    HIGH: ORANGE,
    URGENT: RED,
  },
  "maintenance-type": {
    SERVICE: BLUE,
    REPAIR: RED,
    INSPECTION: GREEN,
  },
};

const SHADCN_VARIANTS: Record<StatusDomain, Record<string, ShadcnBadgeVariant>> = {
  trip: {
    PLANNED: "outline",
    ONGOING: "default",
    COMPLETED: "secondary",
    CANCELLED: "destructive",
  },
  shipment: {
    PENDING: "outline",
    ASSIGNED: "default",
    IN_TRANSIT: "default",
    DELIVERED: "secondary",
    CANCELLED: "destructive",
  },
  vehicle: {
    ACTIVE: "default",
    IN_MAINTENANCE: "default",
    INACTIVE: "secondary",
  },
  driver: {
    ACTIVE: "default",
    INACTIVE: "secondary",
    SUSPENDED: "destructive",
  },
  issue: {
    OPEN: "destructive",
    IN_PROGRESS: "default",
    RESOLVED: "secondary",
    CLOSED: "outline",
  },
  priority: {
    LOW: "outline",
    NORMAL: "secondary",
    HIGH: "default",
    URGENT: "destructive",
  },
  "issue-severity": {
    LOW: "outline",
    NORMAL: "default",
    HIGH: "destructive",
    URGENT: "destructive",
  },
  "maintenance-type": {
    SERVICE: "default",
    REPAIR: "destructive",
    INSPECTION: "secondary",
  },
};

export function formatStatusLabel(value: string): string {
  return value.replace(/_/g, " ");
}

export function statusTailwindClass(domain: StatusDomain, value: string): string {
  return TAILWIND_CLASSES[domain][value] ?? GRAY;
}

export function statusShadcnVariant(domain: StatusDomain, value: string): ShadcnBadgeVariant {
  return SHADCN_VARIANTS[domain][value] ?? "default";
}

/** Trip status on detail pages and nested lists (alias of trip domain). */
export function tripStatusTailwindClass(status: string): string {
  return statusTailwindClass("trip", status);
}

export function shipmentStatusIcon(status: string): LucideIcon {
  switch (status) {
    case "PENDING":
      return Clock;
    case "ASSIGNED":
      return Package;
    case "IN_TRANSIT":
      return Truck;
    case "DELIVERED":
      return CheckCircle;
    case "CANCELLED":
      return XCircle;
    default:
      return Package;
  }
}