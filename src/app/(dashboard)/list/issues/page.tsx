import {
  requireDriverProfileId,
  requirePageActor,
} from "@/lib/auth/rbac";
import { StatsCard } from "@/components/dashboard/stats-card";
import { prisma } from "@/lib/prisma";
import { AlertCircle, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { ITEMS_PER_PAGE } from "@/lib/settings";
import { TableColumn } from "@/components/admin/tables/Table";
import TableSearch from "@/components/admin/tables/TableSearch";
import Pagination from "@/components/admin/tables/Pagination";
import { Prisma } from "@prisma/client";
import { listPage, oneOf, redirectIfPagePastEnd } from "@/lib/list-query";
import { IssuesTable } from "@/components/admin/tables/IssuesTable";
import { issueListInclude, type IssueListItem } from "@/types/entities";

const getColumns = (isAdmin: boolean): TableColumn[] => {
  const columns: TableColumn[] = [
    {
      header: "Type",
      accessor: "type",
      filter: {
        type: "select",
        options: [
          { value: "", label: "All Types" },
          { value: "VEHICLE_BREAKDOWN", label: "Vehicle Breakdown" },
          { value: "ACCIDENT", label: "Accident" },
          { value: "DELAY", label: "Delay" },
          { value: "SHIPMENT_PROBLEM", label: "Shipment Problem" },
          { value: "OTHER", label: "Other" },
        ],
        paramKey: "type",
      },
    },
    {
      header: "Severity",
      accessor: "severity",
      filter: {
        type: "select",
        options: [
          { value: "", label: "All Severities" },
          { value: "LOW", label: "Low" },
          { value: "NORMAL", label: "Normal" },
          { value: "HIGH", label: "High" },
          { value: "URGENT", label: "Urgent" },
        ],
        paramKey: "severity",
      },
    },
    {
      header: "Status",
      accessor: "status",
      filter: {
        type: "select",
        options: [
          { value: "", label: "All Statuses" },
          { value: "OPEN", label: "Open" },
          { value: "IN_PROGRESS", label: "In Progress" },
          { value: "RESOLVED", label: "Resolved" },
          { value: "CLOSED", label: "Closed" },
        ],
        paramKey: "status",
      },
    },
    {
      header: "Description",
      accessor: "description",
    },
    {
      header: "Trip",
      accessor: "trip",
    },
  ];

  if (isAdmin) {
    columns.push({
      header: "Driver",
      accessor: "driver",
    });
  }

  columns.push({
    header: "Reported",
    accessor: "createdAt",
    sortable: true,
  });

  columns.push({
    header: isAdmin ? "Actions" : "View",
    accessor: "actions",
  });

  return columns;
};

interface Props {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    severity?: string;
    type?: string;
  }>;
}

export default async function IssuesPage({ searchParams }: Props) {
  const actor = await requirePageActor(["admin", "driver"]);
  const isAdmin = actor.role === "admin";
  const driverProfileId = !isAdmin ? requireDriverProfileId(actor) : null;

  const params = await searchParams;
  const pageNumber = listPage(params.page);
  const search = params.search || "";
  const statusFilter = params.status || "";
  const severityFilter = params.severity || "";
  const typeFilter = params.type || "";

  const skip = (pageNumber - 1) * ITEMS_PER_PAGE;

  const query: Prisma.IssueWhereInput = {};

  if (driverProfileId) {
    query.driverId = driverProfileId;
  }

  const issueStatus = oneOf(statusFilter, ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const);
  if (issueStatus) {
    query.status = issueStatus;
  }

  const issueSeverity = oneOf(severityFilter, ["LOW", "NORMAL", "HIGH", "URGENT"] as const);
  if (issueSeverity) {
    query.severity = issueSeverity;
  }

  const issueType = oneOf(typeFilter, [
    "VEHICLE_BREAKDOWN",
    "ACCIDENT",
    "DELAY",
    "SHIPMENT_PROBLEM",
    "OTHER",
  ] as const);
  if (issueType) {
    query.type = issueType;
  }

  if (search) {
    const searchOr: Prisma.IssueWhereInput[] = [
      { description: { contains: search, mode: "insensitive" } },
      {
        trip: {
          OR: [
            { departure: { contains: search, mode: "insensitive" } },
            { destination: { contains: search, mode: "insensitive" } },
          ],
        },
      },
    ];
    if (isAdmin) {
      searchOr.push({
        driver: {
          user: {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          },
        },
      });
    }
    query.OR = searchOr;
  }

  const [issuesData, count, openCount, inProgressCount, resolvedCount] = await Promise.all([
    prisma.issue.findMany({
      where: query,
      include: issueListInclude,
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: ITEMS_PER_PAGE,
    }),
    prisma.issue.count({ where: query }),
    prisma.issue.count({ where: { ...query, status: "OPEN" } }),
    prisma.issue.count({ where: { ...query, status: "IN_PROGRESS" } }),
    prisma.issue.count({ where: { ...query, status: "RESOLVED" } }),
  ]);

  redirectIfPagePastEnd("/list/issues", params, pageNumber, count, ITEMS_PER_PAGE);

  const serializedIssues: IssueListItem[] = issuesData;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{isAdmin ? "Issue Management" : "My reported issues"}</h1>
        <p className="mt-1 text-muted-foreground">
          {isAdmin
            ? "View and manage reported issues from drivers"
            : "Track issues you reported on your trips"}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatsCard
          title="Total Issues"
          value={count.toString()}
          icon={AlertCircle}
          description={isAdmin ? "All reported issues" : "Your reports"}
        />
        <StatsCard
          title="Open Issues"
          value={openCount.toString()}
          icon={AlertTriangle}
          description="Awaiting response"
        />
        <StatsCard
          title="In Progress"
          value={inProgressCount.toString()}
          icon={Clock}
          description="Being handled"
        />
        <StatsCard
          title="Resolved"
          value={resolvedCount.toString()}
          icon={CheckCircle}
          description="Marked resolved"
        />
      </div>

      <div className="flex-1 rounded-md border bg-card p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="hidden md:block text-lg font-semibold">
            {isAdmin ? "All Issues" : "Your issues"}
          </h2>
          <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
            <TableSearch
              placeholder={
                isAdmin
                  ? "Search by description, trip route, or driver..."
                  : "Search by description or trip route..."
              }
            />
          </div>
        </div>
        <IssuesTable
          issues={serializedIssues}
          columns={getColumns(isAdmin)}
          isAdmin={isAdmin}
        />
        <Pagination page={pageNumber} totalCount={count} />
      </div>
    </div>
  );
}