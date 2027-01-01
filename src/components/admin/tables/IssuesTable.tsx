"use client";

import { TableRow, TableCell } from "@/components/ui/table";
import { IssueActions } from "@/components/admin/tables/IssueActions";
import { StatusBadge } from "@/components/StatusBadge";
import Table, { TableColumn } from "./Table";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Eye, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import type { IssueListItem } from "@/types/entities";

type IssuesTableProps = {
  issues: IssueListItem[];
  columns: TableColumn[];
  isAdmin: boolean;
};

const getTypeLabel = (type: string): string => {
  const labels: Record<string, string> = {
    VEHICLE_BREAKDOWN: "Vehicle Breakdown",
    ACCIDENT: "Accident",
    DELAY: "Delay",
    SHIPMENT_PROBLEM: "Shipment Problem",
    OTHER: "Other",
  };
  return labels[type] || type;
};

export function IssuesTable({ issues, columns, isAdmin }: IssuesTableProps) {
  return (
    <Table
      columns={columns}
      data={issues}
      renderRow={(issue: IssueListItem) => (
        <TableRow key={issue.id}>
          <TableCell className="font-medium">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-orange-500" />
              <span className="truncate max-w-[200px]">{getTypeLabel(issue.type)}</span>
            </div>
          </TableCell>
          <TableCell>
            <StatusBadge domain="issue-severity" value={issue.severity} display="shadcn" />
          </TableCell>
          <TableCell>
            <StatusBadge domain="issue" value={issue.status} display="shadcn" />
          </TableCell>
          <TableCell>
            <div className="max-w-[300px]">
              <p className="truncate text-sm">{issue.description}</p>
            </div>
          </TableCell>
          <TableCell>
            <Link href={`/list/trips/${issue.tripId}`} className="hover:underline">
              <div className="text-sm">
                <div className="font-medium">{issue.trip.departure}</div>
                <div className="text-muted-foreground">→ {issue.trip.destination}</div>
              </div>
            </Link>
          </TableCell>
          {isAdmin ? (
            <TableCell>
              <div className="text-sm">
                <div className="font-medium">{issue.driver.user.name}</div>
                <div className="text-muted-foreground text-xs">{issue.driver.user.email}</div>
              </div>
            </TableCell>
          ) : null}
          <TableCell className="text-sm text-muted-foreground">
            {format(new Date(issue.createdAt), "MMM dd, yyyy HH:mm")}
          </TableCell>
          <TableCell>
            <div className="flex items-center gap-2">
              <Link href={`/list/issues/${issue.id}`}>
                <Button variant="ghost" size="sm" title="View issue">
                  <Eye className="h-4 w-4" />
                </Button>
              </Link>
              {isAdmin ? <IssueActions issue={issue} /> : null}
            </div>
          </TableCell>
        </TableRow>
      )}
    />
  );
}