import type { Prisma } from "@prisma/client";

// —— Trip list (admin / driver / client tables) ——

export const tripListInclude = {
  driver: {
    select: {
      id: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  },
  vehicle: {
    select: {
      id: true,
      plateNumber: true,
      brand: true,
      model: true,
    },
  },
  _count: {
    select: {
      shipments: true,
      expenses: true,
    },
  },
} satisfies Prisma.TripInclude;

type TripListPayload = Prisma.TripGetPayload<{ include: typeof tripListInclude }>;

export type TripListItem = Omit<TripListPayload, "totalCost" | "distance"> & {
  totalCost: number;
  distance: number | null;
};

// —— Shipment list ——

export const shipmentListInclude = {
  client: {
    select: {
      id: true,
      companyName: true,
      user: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
  trip: {
    select: {
      id: true,
      departure: true,
      destination: true,
    },
  },
} satisfies Prisma.ShipmentInclude;

type ShipmentListPayload = Prisma.ShipmentGetPayload<{ include: typeof shipmentListInclude }>;

export type ShipmentListItem = Omit<ShipmentListPayload, "weight" | "volume" | "price"> & {
  weight: number | null;
  volume: number | null;
  price: number;
};

// —— Driver list ——

export const driverListInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
    },
  },
} satisfies Prisma.DriverProfileInclude;

export type DriverListItem = Prisma.DriverProfileGetPayload<{ include: typeof driverListInclude }>;

// —— Client list ——

export const clientListInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      image: true,
    },
  },
} satisfies Prisma.ClientProfileInclude;

export type ClientListItem = Prisma.ClientProfileGetPayload<{ include: typeof clientListInclude }>;

// —— Vehicle list ——

type VehicleRow = Prisma.VehicleGetPayload<Record<string, never>>;

export type VehicleListItem = Omit<VehicleRow, "capacityWeight" | "capacityVolume"> & {
  capacityWeight: number | null;
  capacityVolume: number | null;
};

// —— Issue list ——

export const issueListInclude = {
  trip: {
    select: {
      id: true,
      departure: true,
      destination: true,
      status: true,
      dateStart: true,
    },
  },
  driver: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
    },
  },
} satisfies Prisma.IssueInclude;

export type IssueListItem = Prisma.IssueGetPayload<{ include: typeof issueListInclude }>;

/** Shipment admin dropdown: clients with user contact fields. */
export const shipmentAdminClientInclude = {
  user: {
    select: {
      name: true,
      email: true,
    },
  },
} satisfies Prisma.ClientProfileInclude;

export type ShipmentAdminClientOption = Prisma.ClientProfileGetPayload<{
  include: typeof shipmentAdminClientInclude;
}>;

export type ShipmentAdminTripOption = {
  id: string;
  departure: string;
  destination: string;
  dateStart: Date;
  status: string;
};

// —— Maintenance list ——

export const maintenanceListInclude = {
  vehicle: {
    select: {
      id: true,
      plateNumber: true,
      brand: true,
      model: true,
    },
  },
} satisfies Prisma.MaintenanceInclude;

type MaintenanceListPayload = Prisma.MaintenanceGetPayload<{ include: typeof maintenanceListInclude }>;

export type MaintenanceListItem = Omit<MaintenanceListPayload, "cost"> & {
  cost: number;
};