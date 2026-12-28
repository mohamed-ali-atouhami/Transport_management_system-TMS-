type LoadLine = {
  weight: number | null | undefined;
  volume: number | null | undefined;
};

type VehicleCaps = {
  capacityWeight: number | null | undefined;
  capacityVolume: number | null | undefined;
};

function sumNullable(values: (number | null | undefined)[]): number | null {
  let total = 0;
  let any = false;
  for (const v of values) {
    if (v == null) continue;
    total += v;
    any = true;
  }
  return any ? total : null;
}

export function totalShipmentLoad(shipments: LoadLine[]): { weight: number | null; volume: number | null } {
  return {
    weight: sumNullable(shipments.map((s) => (s.weight != null ? Number(s.weight) : null))),
    volume: sumNullable(shipments.map((s) => (s.volume != null ? Number(s.volume) : null))),
  };
}

/** D20: block assignment when totals exceed known vehicle capacity. */
export function capacityExceededMessage(
  vehicle: VehicleCaps,
  onTrip: LoadLine[],
  incoming: LoadLine,
): string | null {
  const totals = totalShipmentLoad([...onTrip, incoming]);

  if (vehicle.capacityWeight != null && totals.weight != null && totals.weight > Number(vehicle.capacityWeight)) {
    return `Total weight (${totals.weight}) exceeds vehicle capacity (${Number(vehicle.capacityWeight)}).`;
  }
  if (vehicle.capacityVolume != null && totals.volume != null && totals.volume > Number(vehicle.capacityVolume)) {
    return `Total volume (${totals.volume}) exceeds vehicle capacity (${Number(vehicle.capacityVolume)}).`;
  }
  return null;
}