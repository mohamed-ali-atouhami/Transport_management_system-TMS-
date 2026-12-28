import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type TripWriter = Prisma.TransactionClient | typeof prisma;

export function isFinishedTripStatus(status: string): boolean {
  return status === "COMPLETED" || status === "CANCELLED";
}

/**
 * A planned/ongoing trip overlaps the requested window when the two ranges intersect.
 * A missing end date means the trip stays open, so it conflicts with anything that
 * starts on or after its own start (and with any new open-ended assignment).
 */
export function activeTripOverlapWhere(
  dateStart: Date,
  dateEnd?: Date | null
): Prisma.TripWhereInput {
  return {
    status: { in: ["PLANNED", "ONGOING"] },
    AND: [
      ...(dateEnd ? [{ dateStart: { lte: dateEnd } } satisfies Prisma.TripWhereInput] : []),
      {
        OR: [{ dateEnd: null }, { dateEnd: { gte: dateStart } }],
      },
    ],
  };
}

/**
 * Trip.totalCost is the sum of shipment prices on that trip.
 * Cancelled shipments are excluded. Recompute instead of incrementing,
 * because price edits, unassignment, and cancellation all change the total.
 */
export async function syncTripTotalCost(
  tripId: string | null | undefined,
  db: TripWriter = prisma
) {
  if (!tripId) return;

  const aggregate = await db.shipment.aggregate({
    where: {
      tripId,
      status: { not: "CANCELLED" },
    },
    _sum: { price: true },
  });

  await db.trip.update({
    where: { id: tripId },
    data: { totalCost: aggregate._sum.price ?? 0 },
  });
}

export function revalidateTransportData() {
  revalidatePath("/admin");
  revalidatePath("/driver");
  revalidatePath("/client");
  revalidatePath("/list/trips");
  revalidatePath("/list/trips/[id]", "page");
  revalidatePath("/list/shipments");
  revalidatePath("/list/shipments/[id]", "page");
  revalidatePath("/list/expenses");
  revalidatePath("/list/issues");
  revalidatePath("/notifications");
}
