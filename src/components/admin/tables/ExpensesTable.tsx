"use client";

import { TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ExpenseActions } from "@/components/admin/tables/ExpenseActions";
import Table, { TableColumn } from "./Table";
import { CloudinaryImage } from "@/components/cloudinary-image";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

type Expense = {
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

type ExpensesTableProps = {
  expenses: Expense[];
  trips: Array<{ id: string; departure: string; destination: string; dateStart: Date }>;
  vehicles: Array<{ id: string; plateNumber: string; brand: string; model: string; type: string }>;
  columns: TableColumn[];
};

const getTypeBadgeVariant = (type: string): "default" | "secondary" | "destructive" | "outline" => {
  switch (type) {
    case "FUEL":
      return "default";
    case "TOLL":
      return "secondary";
    case "REPAIR":
      return "destructive";
    case "MAINTENANCE":
      return "outline";
    case "OTHER":
      return "secondary";
    default:
      return "default";
  }
};

const formatDate = (date: Date | null) => {
  if (!date) return "-";
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
};

export function ExpensesTable({ expenses, trips, vehicles, columns }: ExpensesTableProps) {
  const renderRow = (expense: Expense) => {
    return (
      <TableRow key={expense.id}>
        <TableCell>
          <Badge variant={getTypeBadgeVariant(expense.type)}>{expense.type}</Badge>
        </TableCell>
        <TableCell className="hidden md:table-cell">
          <div className="font-medium">${expense.amount.toFixed(2)}</div>
        </TableCell>
        <TableCell className="hidden md:table-cell">
          {formatDate(expense.date)}
        </TableCell>
        <TableCell className="hidden lg:table-cell">
          {expense.trip ? (
            <div>
              <div className="text-xs">{expense.trip.departure}</div>
              <div className="text-xs text-muted-foreground">→ {expense.trip.destination}</div>
            </div>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </TableCell>
        <TableCell className="hidden lg:table-cell">
          {expense.vehicle ? (
            <div>
              <div className="font-medium">{expense.vehicle.plateNumber}</div>
              <div className="text-xs text-muted-foreground">{expense.vehicle.brand} {expense.vehicle.model}</div>
            </div>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </TableCell>
        <TableCell className="hidden lg:table-cell">
          {expense.note ? (
            <div className="max-w-[200px] truncate">{expense.note}</div>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </TableCell>
        <TableCell className="hidden md:table-cell">
          {expense.receiptUrl ? (
            <Link
              href={expense.receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2"
              title="View receipt"
            >
              <CloudinaryImage
                src={expense.receiptUrl}
                alt="Receipt"
                width={40}
                height={40}
                className="h-10 w-10 rounded-md border border-input object-cover"
                sizes="40px"
              />
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </TableCell>
        <TableCell>
          <ExpenseActions expense={expense} trips={trips} vehicles={vehicles} />
        </TableCell>
      </TableRow>
    );
  };

  return <Table columns={columns} renderRow={renderRow} data={expenses} />;
}

