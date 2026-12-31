"use client";

import { TableRow, TableCell } from "@/components/ui/table";
import { VehicleActions } from "@/components/admin/tables/VehicleActions";
import { StatusBadge } from "@/components/StatusBadge";
import Table, { TableColumn } from "./Table";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Eye, Truck } from "lucide-react";
import { CloudinaryImage } from "@/components/cloudinary-image";
import type { VehicleListItem } from "@/types/entities";

type VehiclesTableProps = {
  vehicles: VehicleListItem[];
  columns: TableColumn[];
};

export function VehiclesTable({ vehicles, columns }: VehiclesTableProps) {
  const renderRow = (vehicle: VehicleListItem) => {
    return (
      <TableRow key={vehicle.id} className="hover:bg-gray-50">
        <TableCell>
          <Link href={`/list/vehicles/${vehicle.id}`} className="block hover:text-primary transition-colors">
            <div className="flex items-center gap-3">
              {vehicle.image ? (
                <div className="w-10 h-10 rounded-md overflow-hidden border border-input flex-shrink-0">
                  <CloudinaryImage
                    src={vehicle.image}
                    alt={`${vehicle.brand} ${vehicle.model}`}
                    width={40}
                    height={40}
                    className="h-full w-full"
                    sizes="40px"
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-md bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0">
                  <Truck className="w-5 h-5 text-white" />
                </div>
              )}
              <div>
                <div className="font-medium">{vehicle.plateNumber}</div>
                <div className="text-xs text-muted-foreground">{vehicle.brand} {vehicle.model}</div>
              </div>
            </div>
          </Link>
        </TableCell>
        <TableCell className="hidden md:table-cell">
          <div className="font-medium">{vehicle.type}</div>
        </TableCell>
        <TableCell className="hidden md:table-cell">
          <div>
            <div className="font-medium">{vehicle.brand} {vehicle.model}</div>
          </div>
        </TableCell>
        <TableCell>
          <StatusBadge domain="vehicle" value={vehicle.status} display="shadcn" />
        </TableCell>
        <TableCell className="hidden lg:table-cell">{vehicle.mileage.toLocaleString("en-US")} km</TableCell>
        <TableCell>
          <div className="flex items-center gap-2">
            <Link href={`/list/vehicles/${vehicle.id}`}>
              <Button variant="ghost" size="sm">
                <Eye className="h-4 w-4" />
              </Button>
            </Link>
            <VehicleActions vehicle={vehicle} />
          </div>
        </TableCell>
      </TableRow>
    );
  };

  return <Table columns={columns} renderRow={renderRow} data={vehicles} />;
}

