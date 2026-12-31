import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Sets `Vehicle.lastServiceDate` to the latest maintenance `date` for that vehicle (or null). */
export async function syncVehicleLastServiceDate(
  vehicleId: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const db = tx ?? prisma;
  const latest = await db.maintenance.aggregate({
    where: { vehicleId },
    _max: { date: true },
  });

  await db.vehicle.update({
    where: { id: vehicleId },
    data: { lastServiceDate: latest._max.date ?? null },
  });
}