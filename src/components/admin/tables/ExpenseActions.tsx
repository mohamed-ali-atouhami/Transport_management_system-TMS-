"use client";

import FormModal from "@/components/admin/forms/FormModal";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableRowActions } from "@/components/admin/tables/TableRowActions";
import { useState } from "react";
import { useRouter } from "next/navigation";

export type Expense = {
  id: string;
  tripId: string | null;
  vehicleId: string | null;
  type: "FUEL" | "TOLL" | "REPAIR" | "MAINTENANCE" | "OTHER";
  amount: number;
  date: Date;
  note: string | null;
  receiptUrl: string | null;
  createdAt: Date;
  trip: {
    id: string;
    departure: string;
    destination: string;
  } | null;
  vehicle: {
    id: string;
    plateNumber: string;
    brand: string;
    model: string;
  } | null;
  createdBy: {
    id: string;
    name: string;
    email: string;
  } | null;
};

interface ExpenseActionsProps {
  expense: Expense;
  trips: Array<{ id: string; departure: string; destination: string; dateStart: Date }>;
  vehicles: Array<{ id: string; plateNumber: string; brand: string; model: string; type: string }>;
}

export function ExpenseActions({ expense, trips, vehicles }: ExpenseActionsProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const router = useRouter();

  // Convert expense to the format expected by ExpenseForm
  const expenseData = {
    id: expense.id,
    tripId: expense.tripId,
    vehicleId: expense.vehicleId,
    type: expense.type,
    amount: expense.amount,
    date: expense.date,
    note: expense.note,
    receiptUrl: expense.receiptUrl,
  };

  const relatedData = {
    trips,
    vehicles: vehicles.map(vehicle => ({
      ...vehicle,
      label: `${vehicle.brand} ${vehicle.model} - ${vehicle.plateNumber}`,
    })),
  };

  return (
    <TableRowActions open={dropdownOpen} onOpenChange={setDropdownOpen} label="">
        <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
          <FormModal 
            table="expenses" 
            type="edit" 
            data={expenseData} 
            id={expense.id} 
            relatedData={relatedData}
            onSuccess={() => {
              setDropdownOpen(false);
              router.refresh();
            }}
          />
        </DropdownMenuItem>
        <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
          <FormModal 
            table="expenses" 
            type="delete" 
            id={expense.id}
            onSuccess={() => {
              setDropdownOpen(false);
              router.refresh();
            }}
          />
        </DropdownMenuItem>
    </TableRowActions>
  );
}

