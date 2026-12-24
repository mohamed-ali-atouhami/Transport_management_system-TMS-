import type { Prisma } from "@prisma/client";

/** Planned or ongoing trip whose scheduled window includes `at`. */
export function tripCoveringInstantWhere(at: Date): Prisma.TripWhereInput {
  return {
    status: { in: ["PLANNED", "ONGOING"] },
    dateStart: { lte: at },
    OR: [{ dateEnd: null }, { dateEnd: { gte: at } }],
  };
}

/** Active vehicles not tied up on a trip covering `at` (B5). */
export function availableVehicleWhere(at: Date): Prisma.VehicleWhereInput {
  return {
    status: "ACTIVE",
    trips: {
      none: tripCoveringInstantWhere(at),
    },
  };
}