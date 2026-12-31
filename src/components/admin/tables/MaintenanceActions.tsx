"use client";

import FormModal from "@/components/admin/forms/FormModal";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableRowActions } from "@/components/admin/tables/TableRowActions";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MaintenanceListItem } from "@/types/entities";

type MaintenanceActionsProps = {
  maintenance: MaintenanceListItem;
  vehicles: Array<{
    id: string;
    plateNumber: string;
    brand: string;
    model: string;
    type: string;
    label?: string;
  }>;
};

export function MaintenanceActions({ maintenance, vehicles }: MaintenanceActionsProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const router = useRouter();

  const data = {
    id: maintenance.id,
    vehicleId: maintenance.vehicleId,
    date: maintenance.date,
    cost: maintenance.cost,
    description: maintenance.description,
    type: maintenance.type,
  };

  const relatedData = {
    vehicles: vehicles.map((vehicle) => ({
      ...vehicle,
      label: vehicle.label ?? `${vehicle.plateNumber} — ${vehicle.brand} ${vehicle.model}`,
    })),
  };

  return (
    <TableRowActions open={dropdownOpen} onOpenChange={setDropdownOpen} label="">
      <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
        <FormModal
          table="maintenances"
          type="edit"
          data={data}
          id={maintenance.id}
          relatedData={relatedData}
          onSuccess={() => {
            setDropdownOpen(false);
            router.refresh();
          }}
        />
      </DropdownMenuItem>
      <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
        <FormModal
          table="maintenances"
          type="delete"
          id={maintenance.id}
          onSuccess={() => {
            setDropdownOpen(false);
            router.refresh();
          }}
        />
      </DropdownMenuItem>
    </TableRowActions>
  );
}