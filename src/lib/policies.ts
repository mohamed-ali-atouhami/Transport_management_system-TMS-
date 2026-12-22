import type { Actor } from "@/lib/rbac";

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

/** Positive allow-list for internal fields (expenses, driver PII, admin actions). */
export function canSeeTripInternalDetails(actor: Actor): boolean {
  return actor.role === "admin" || actor.role === "driver";
}

export function canSeeShipmentInternalDetails(actor: Actor): boolean {
  return actor.role === "admin" || actor.role === "driver";
}