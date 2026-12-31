"use client";

import { TableRow, TableCell } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import Table, { TableColumn } from "./Table";
import Link from "next/link";
import { formatCurrency } from "@/lib/display/format";
import type { MaintenanceListItem } from "@/types/entities";
import { MaintenanceActions } from "@/components/admin/tables/MaintenanceActions";
import LocalDateTime from "@/components/LocalDateTime";

type MaintenancesTableProps = {
  maintenances: MaintenanceListItem[];
  vehicles: Array<{
    id: string;
    plateNumber: string;
    brand: string;
    model: string;
    type: string;
  }>;
  columns: TableColumn[];
};

export function MaintenancesTable({ maintenances, vehicles, columns }: MaintenancesTableProps) {
  const renderRow = (row: MaintenanceListItem) => (
    <TableRow key={row.id}>
      <TableCell>
        <Link
          href={`/list/vehicles/${row.vehicle.id}`}
          className="font-medium hover:text-primary"
        >
          {row.vehicle.plateNumber}
        </Link>
        <p className="text-xs text-muted-foreground">
          {row.vehicle.brand} {row.vehicle.model}
        </p>
      </TableCell>
      <TableCell>
        <StatusBadge domain="maintenance-type" value={row.type} />
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <LocalDateTime value={row.date} withTime={false} />
      </TableCell>
      <TableCell className="hidden md:table-cell">{formatCurrency(Number(row.cost))}</TableCell>
      <TableCell className="hidden lg:table-cell max-w-xs truncate text-muted-foreground">
        {row.description || "—"}
      </TableCell>
      <TableCell>
        <MaintenanceActions maintenance={row} vehicles={vehicles} />
      </TableCell>
    </TableRow>
  );

  return (
    <Table
      data={maintenances as MaintenanceListItem[] & Record<string, unknown>[]}
      columns={columns}
      renderRow={(row) => renderRow(row as MaintenanceListItem)}
    />
  );
}