import { requirePageActor } from "@/lib/auth/rbac";
import { StatsCard } from "@/components/dashboard/stats-card";
import FormContainer from "@/components/admin/forms/FormContainer";
import { prisma } from "@/lib/prisma";
import { ClipboardList, DollarSign, Wrench } from "lucide-react";
import { ITEMS_PER_PAGE } from "@/lib/settings";
import { TableColumn } from "@/components/admin/tables/Table";
import TableSearch from "@/components/admin/tables/TableSearch";
import Pagination from "@/components/admin/tables/Pagination";
import { Prisma } from "@prisma/client";
import { listPage, oneOf, redirectIfPagePastEnd } from "@/lib/list-query";
import { MaintenancesTable } from "@/components/admin/tables/MaintenancesTable";
import { maintenanceListInclude, type MaintenanceListItem } from "@/types/entities";
import { formatCurrency } from "@/lib/display/format";

const getColumns = (): TableColumn[] => [
  { header: "Vehicle", accessor: "vehicle" },
  {
    header: "Type",
    accessor: "type",
    filter: {
      type: "select",
      paramKey: "type",
      options: [
        { value: "", label: "All Types" },
        { value: "SERVICE", label: "Service" },
        { value: "REPAIR", label: "Repair" },
        { value: "INSPECTION", label: "Inspection" },
      ],
    },
  },
  { header: "Date", accessor: "date", className: "hidden md:table-cell" },
  { header: "Cost", accessor: "cost", className: "hidden md:table-cell" },
  { header: "Description", accessor: "description", className: "hidden lg:table-cell" },
  { header: "Actions", accessor: "actions" },
];

type SearchParams = Promise<Record<string, string | undefined>>;

export default async function MaintenanceListPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePageActor(["admin"]);

  const params = await searchParams;
  const pageNumber = listPage(params.page);
  const { search, type } = params;

  const where: Prisma.MaintenanceWhereInput = {};

  if (type) {
    where.type = oneOf(type, ["SERVICE", "REPAIR", "INSPECTION"] as const);
  }

  if (search) {
    where.OR = [
      { description: { contains: search, mode: "insensitive" } },
      { vehicle: { plateNumber: { contains: search, mode: "insensitive" } } },
      { vehicle: { brand: { contains: search, mode: "insensitive" } } },
      { vehicle: { model: { contains: search, mode: "insensitive" } } },
    ];
  }

  const [count, totalCostAgg, serviceCount, rows, vehicles] = await Promise.all([
    prisma.maintenance.count({ where }),
    prisma.maintenance.aggregate({ where, _sum: { cost: true } }),
    prisma.maintenance.count({ where: { ...where, type: "SERVICE" } }),
    prisma.maintenance.findMany({
      where,
      include: maintenanceListInclude,
      orderBy: { date: "desc" },
      skip: ITEMS_PER_PAGE * (pageNumber - 1),
      take: ITEMS_PER_PAGE,
    }),
    prisma.vehicle.findMany({
      select: {
        id: true,
        plateNumber: true,
        brand: true,
        model: true,
        type: true,
      },
      orderBy: { plateNumber: "asc" },
    }),
  ]);

  redirectIfPagePastEnd("/list/maintenance", params, pageNumber, count, ITEMS_PER_PAGE);

  const maintenances: MaintenanceListItem[] = rows.map((row) => ({
    ...row,
    cost: Number(row.cost),
  }));

  const totalCost = Number(totalCostAgg._sum.cost ?? 0);

  const vehiclesData = vehicles.map((vehicle) => ({
    ...vehicle,
    label: `${vehicle.plateNumber} — ${vehicle.brand} ${vehicle.model}`,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Maintenance</h1>
        <p className="mt-1 text-muted-foreground">Service, repair, and inspection history for your fleet</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <StatsCard title="Records" value={count} icon={ClipboardList} />
        <StatsCard title="Service visits" value={serviceCount} icon={Wrench} />
        <StatsCard title="Total cost" value={formatCurrency(totalCost)} icon={DollarSign} />
      </div>

      <div className="flex-1 rounded-md bg-card p-4">
        <div className="mb-4 flex flex-col items-center justify-between gap-4 md:flex-row">
          <h2 className="text-lg font-semibold">All records</h2>
          <div className="flex w-full flex-col items-center gap-4 md:w-auto md:flex-row">
            <TableSearch placeholder="Search vehicle or notes..." />
            <FormContainer table="maintenances" type="create" />
          </div>
        </div>
        <MaintenancesTable
          maintenances={maintenances}
          vehicles={vehiclesData}
          columns={getColumns()}
        />
        <Pagination page={pageNumber} totalCount={count} />
      </div>
    </div>
  );
}