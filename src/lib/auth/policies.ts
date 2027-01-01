import type { Actor } from "@/lib/auth/rbac";

export function canViewTrip(
  actor: Actor,
  trip: { driverId: string; shipments: { clientId: string }[] },
): boolean {
  switch (actor.role) {
    case "admin":
      return true;
    case "driver":
      return actor.driverProfileId !== null && actor.driverProfileId === trip.driverId;
    case "client":
      return (
        actor.clientProfileId !== null &&
        trip.shipments.some((s) => s.clientId === actor.clientProfileId)
      );
    default:
      return false;
  }
}

export function canViewShipment(
  actor: Actor,
  shipment: { clientId: string; trip: { driverId: string } | null },
): boolean {
  switch (actor.role) {
    case "admin":
      return true;
    case "client":
      return actor.clientProfileId !== null && actor.clientProfileId === shipment.clientId;
    case "driver":
      return (
        actor.driverProfileId !== null &&
        shipment.trip !== null &&
        shipment.trip.driverId === actor.driverProfileId
      );
    default:
      return false;
  }
}

export function canViewDriverProfile(actor: Actor, driverProfileId: string): boolean {
  switch (actor.role) {
    case "admin":
      return true;
    case "driver":
      return actor.driverProfileId !== null && actor.driverProfileId === driverProfileId;
    default:
      return false;
  }
}

export function canViewClientProfile(actor: Actor, clientProfileId: string): boolean {
  switch (actor.role) {
    case "admin":
      return true;
    case "client":
      return actor.clientProfileId !== null && actor.clientProfileId === clientProfileId;
    default:
      return false;
  }
}

/** Admin sees all issues; drivers only their own reports (M5 e). */
export function canViewIssue(actor: Actor, issue: { driverId: string }): boolean {
  switch (actor.role) {
    case "admin":
      return true;
    case "driver":
      return actor.driverProfileId !== null && actor.driverProfileId === issue.driverId;
    default:
      return false;
  }
}

/** Positive allow-list for internal fields (expenses, admin-only actions). */
export function canSeeTripInternalDetails(actor: Actor): boolean {
  return actor.role === "admin";
}

export function canSeeShipmentInternalDetails(actor: Actor): boolean {
  return actor.role === "admin";
}

/** D4: shipment price is visible to admin and client, not drivers. */
export function canSeeShipmentPrice(actor: Actor): boolean {
  return actor.role === "admin" || actor.role === "client";
}

/** D4: drivers see client phone for delivery; email is admin/client only. */
export function canSeeShipmentClientEmail(actor: Actor): boolean {
  return actor.role === "admin" || actor.role === "client";
}

export function canSeeTripFinancials(actor: Actor): boolean {
  return actor.role === "admin";
}