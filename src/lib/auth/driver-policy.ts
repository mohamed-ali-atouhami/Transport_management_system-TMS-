import type { TripStatus } from "@prisma/client";

/** D3: drivers may start/complete trips; only admins cancel trips. */
export const DRIVER_ALLOWED_TRIP_TRANSITIONS: Record<TripStatus, TripStatus[]> = {
  PLANNED: ["ONGOING"],
  ONGOING: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const DRIVER_CANNOT_CANCEL_TRIP_MESSAGE =
  "Drivers cannot cancel trips. Report an issue and an admin will cancel if needed.";

export function driverCanTransitionTrip(from: TripStatus, to: TripStatus): boolean {
  return DRIVER_ALLOWED_TRIP_TRANSITIONS[from].includes(to);
}