import type { LucideIcon } from "lucide-react";
import {
  AlertCircle,
  Bell,
  Building2,
  DollarSign,
  LayoutDashboard,
  Package,
  Route,
  ScrollText,
  Wrench,
  Truck,
  UserCheck,
  Users,
} from "lucide-react";

export type DashboardRole = "admin" | "driver" | "client";

export type DashboardNavItem = {
  name: string;
  href: string | ((role: DashboardRole) => string);
  icon: LucideIcon;
  visible: DashboardRole[];
};

export const dashboardNavigation: DashboardNavItem[] = [
  {
    name: "Dashboard",
    href: (role) => `/${role}`,
    icon: LayoutDashboard,
    visible: ["admin", "driver", "client"],
  },
  { name: "Users", href: "/list/users", icon: Users, visible: ["admin"] },
  { name: "Drivers", href: "/list/drivers", icon: UserCheck, visible: ["admin"] },
  { name: "Clients", href: "/list/clients", icon: Building2, visible: ["admin"] },
  { name: "Vehicles", href: "/list/vehicles", icon: Truck, visible: ["admin"] },
  { name: "Maintenance", href: "/list/maintenance", icon: Wrench, visible: ["admin"] },
  { name: "Trips", href: "/list/trips", icon: Route, visible: ["admin", "driver", "client"] },
  {
    name: "Shipments",
    href: "/list/shipments",
    icon: Package,
    visible: ["admin", "driver", "client"],
  },
  { name: "Issues", href: "/list/issues", icon: AlertCircle, visible: ["admin", "driver"] },
  { name: "Expenses", href: "/list/expenses", icon: DollarSign, visible: ["admin"] },
  { name: "Audit log", href: "/list/audit", icon: ScrollText, visible: ["admin"] },
  {
    name: "Notifications",
    href: "/notifications",
    icon: Bell,
    visible: ["admin", "driver", "client"],
  },
  {
    name: "My profile",
    href: "/client/profile",
    icon: Building2,
    visible: ["client"],
  },
];

export function getDashboardTitle(role: DashboardRole | undefined) {
  switch (role) {
    case "admin":
      return "TMS Admin";
    case "driver":
      return "TMS Driver";
    case "client":
      return "TMS Client";
    default:
      return "TMS";
  }
}

export function getDashboardHref(role: DashboardRole | undefined) {
  if (!role) return "/";
  return `/${role}`;
}

const LIST_RESOURCE_LABELS: Record<string, string> = {
  users: "Users",
  drivers: "Drivers",
  clients: "Clients",
  vehicles: "Vehicles",
  maintenance: "Maintenance",
  trips: "Trips",
  shipments: "Shipments",
  issues: "Issues",
  expenses: "Expenses",
  audit: "Audit log",
};

export type BreadcrumbItem = { label: string; href?: string };

/** Path-only breadcrumbs for the dashboard header (M4 b). */
export function getDashboardBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return [{ label: "Home", href: "/" }];
  }

  const [first, second, third] = segments;

  if (first === "admin" || first === "driver" || first === "client") {
    if (segments.length === 1) {
      return [{ label: "Dashboard", href: `/${first}` }];
    }
    if (first === "client" && second === "profile") {
      return [
        { label: "Dashboard", href: "/client" },
        { label: "My profile" },
      ];
    }
  }

  if (first === "notifications") {
    return [{ label: "Notifications", href: "/notifications" }];
  }

  if (first === "list" && second) {
    const listHref = `/list/${second}`;
    const resourceLabel = LIST_RESOURCE_LABELS[second] ?? second;
    if (!third) {
      return [{ label: resourceLabel, href: listHref }];
    }
    return [
      { label: resourceLabel, href: listHref },
      { label: "Details" },
    ];
  }

  const href = `/${segments.join("/")}`;
  const label = segments[segments.length - 1]!.replace(/-/g, " ");
  return [{ label: label.charAt(0).toUpperCase() + label.slice(1), href }];
}