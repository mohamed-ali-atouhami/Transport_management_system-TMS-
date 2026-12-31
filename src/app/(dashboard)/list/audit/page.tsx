import { requirePageActor } from "@/lib/auth/rbac";
import { prisma } from "@/lib/prisma";
import { ITEMS_PER_PAGE } from "@/lib/settings";
import Pagination from "@/components/admin/tables/Pagination";
import { listPage, redirectIfPagePastEnd } from "@/lib/list-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import LocalDateTime from "@/components/LocalDateTime";
import Link from "next/link";

type SearchParams = Promise<{ page?: string }>;

export default async function AuditLogPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePageActor(["admin"]);

  const resolvedParams = await searchParams;
  const page = listPage(resolvedParams.page);

  const total = await prisma.auditEvent.count();

  redirectIfPagePastEnd("/list/audit", resolvedParams, page, total, ITEMS_PER_PAGE);

  const events = await prisma.auditEvent.findMany({
    orderBy: { createdAt: "desc" },
    skip: ITEMS_PER_PAGE * (page - 1),
    take: ITEMS_PER_PAGE,
    include: {
      actor: {
        select: { name: true },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Audit log</h1>
        <p className="mt-1 text-muted-foreground">
          Append-only record of trip, shipment, and user administration actions.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent events</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Change</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    No audit events yet.
                  </TableCell>
                </TableRow>
              ) : (
                events.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="whitespace-nowrap text-sm">
                      <LocalDateTime value={event.createdAt} />
                    </TableCell>
                    <TableCell className="text-sm">
                      {event.actor?.name ?? "—"}
                      {event.actorRole && (
                        <span className="ml-1 text-xs text-muted-foreground">({event.actorRole})</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {entityLink(event.entityType, event.entityId)}
                    </TableCell>
                    <TableCell className="text-sm">{event.action}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatChange(event.fromValue, event.toValue)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {total > 0 && <Pagination page={page} totalCount={total} pageSize={ITEMS_PER_PAGE} />}
    </div>
  );
}

function formatChange(from: string | null, to: string | null) {
  if (from && to) return `${from} → ${to}`;
  if (to) return `→ ${to}`;
  if (from) return `${from} → —`;
  return "—";
}

function entityLink(entityType: string, entityId: string) {
  const label = `${entityType} ${entityId.slice(0, 8)}…`;
  switch (entityType) {
    case "SHIPMENT":
      return (
        <Link href={`/list/shipments/${entityId}`} className="text-primary hover:underline">
          {label}
        </Link>
      );
    case "TRIP":
      return (
        <Link href={`/list/trips/${entityId}`} className="text-primary hover:underline">
          {label}
        </Link>
      );
    case "USER":
      return (
        <Link href="/list/users" className="text-primary hover:underline">
          {label}
        </Link>
      );
    default:
      return label;
  }
}