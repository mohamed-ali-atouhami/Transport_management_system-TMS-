"use client";

import FormModal from "@/components/admin/forms/FormModal";
import { StatusFormModal } from "@/components/admin/forms/StatusFormModal";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableRowActions } from "@/components/admin/tables/TableRowActions";
import { Settings } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { TripListItem } from "@/types/entities";

interface TripActionsProps {
  trip: TripListItem;
  drivers: Array<{ id: string; name: string; email: string; licenseNumber: string }>;
  vehicles: Array<{ id: string; label: string; plateNumber: string; brand: string; model: string; type: string }>;
}

export function TripActions({ trip, drivers, vehicles }: TripActionsProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const router = useRouter();

  // Convert trip to the format expected by TripForm
  const tripData = {
    id: trip.id,
    driverId: trip.driverId,
    vehicleId: trip.vehicleId,
    departure: trip.departure,
    destination: trip.destination,
    dateStart: trip.dateStart,
    dateEnd: trip.dateEnd,
    estimatedDuration: trip.estimatedDuration,
    actualDuration: trip.actualDuration,
    distance: trip.distance,
    status: trip.status,
    totalCost: trip.totalCost,
    notes: trip.notes,
  };

  const relatedData = {
    drivers,
    vehicles,
  };

  return (
    <>
      <TableRowActions open={dropdownOpen} onOpenChange={setDropdownOpen} label="">
          <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
            <FormModal 
              table="trips" 
              type="edit" 
              data={tripData} 
              id={trip.id} 
              relatedData={relatedData}
              onSuccess={() => {
                setDropdownOpen(false);
                router.refresh();
              }}
            />
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setStatusDialogOpen(true);
            }}
          >
            <Settings className="mr-2 h-4 w-4" />
            Change Status
          </DropdownMenuItem>
          <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
            <FormModal 
              table="trips" 
              type="delete" 
              id={trip.id}
              onSuccess={() => {
                setDropdownOpen(false);
                router.refresh();
              }}
            />
          </DropdownMenuItem>
      </TableRowActions>
      <StatusFormModal
        table="trips"
        id={trip.id}
        currentStatus={trip.status}
        displayInfo={`${trip.departure} → ${trip.destination}`}
        open={statusDialogOpen}
        onOpenChange={(open) => {
          setStatusDialogOpen(open);
          if (!open) {
            setDropdownOpen(false);
          }
        }}
        onSuccess={() => {
          setDropdownOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}
