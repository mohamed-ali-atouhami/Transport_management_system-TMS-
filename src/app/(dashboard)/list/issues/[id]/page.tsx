import { requirePageActor } from "@/lib/auth/rbac";
import { canViewIssue } from "@/lib/auth/policies";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Route, User } from "lucide-react";
import { format } from "date-fns";
import { StatusBadge } from "@/components/StatusBadge";
import { IssueDetailActions } from "@/components/issues/IssueDetailActions";

interface Props {
  params: Promise<{ id: string }>;
}

const typeLabels: Record<string, string> = {
  VEHICLE_BREAKDOWN: "Vehicle breakdown",
  ACCIDENT: "Accident",
  DELAY: "Delay",
  SHIPMENT_PROBLEM: "Shipment problem",
  OTHER: "Other",
};

export default async function IssueDetailPage({ params }: Props) {
  const actor = await requirePageActor(["admin", "driver"]);
  const { id } = await params;

  const issue = await prisma.issue.findUnique({
    where: { id },
    include: {
      trip: {
        select: {
          id: true,
          departure: true,
          destination: true,
          status: true,
          dateStart: true,
          dateEnd: true,
        },
      },
      driver: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!issue || !canViewIssue(actor, issue)) {
    notFound();
  }

  const isAdmin = actor.role === "admin";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/list/issues">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to issues
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">Issue details</h1>
            <p className="mt-1 text-muted-foreground">Reported {format(issue.createdAt, "PPpp")}</p>
          </div>
        </div>
        {isAdmin ? (
          <IssueDetailActions
            issue={{
              id: issue.id,
              status: issue.status,
              resolution: issue.resolution,
            }}
          />
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {typeLabels[issue.type] ?? issue.type}
              <StatusBadge domain="issue-severity" value={issue.severity} display="shadcn" />
              <StatusBadge domain="issue" value={issue.status} display="shadcn" />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Description</p>
              <p className="mt-1 whitespace-pre-wrap">{issue.description}</p>
            </div>
            {issue.resolution ? (
              <div className="rounded-lg border p-4">
                <p className="text-sm font-medium text-muted-foreground">Resolution</p>
                <p className="mt-1 whitespace-pre-wrap">{issue.resolution}</p>
                {issue.resolvedAt ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Resolved {format(issue.resolvedAt, "PPpp")}
                  </p>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Route className="h-4 w-4" />
                Related trip
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-medium">
                {issue.trip.departure} → {issue.trip.destination}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {format(new Date(issue.trip.dateStart), "PPp")}
              </p>
              <Button variant="outline" size="sm" className="mt-3" asChild>
                <Link href={`/list/trips/${issue.trip.id}`}>Open trip</Link>
              </Button>
            </CardContent>
          </Card>

          {isAdmin ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <User className="h-4 w-4" />
                  Reported by
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-medium">{issue.driver.user.name}</p>
                {issue.driver.user.email ? (
                  <p className="text-sm text-muted-foreground">{issue.driver.user.email}</p>
                ) : null}
                <Button variant="outline" size="sm" className="mt-3" asChild>
                  <Link href={`/list/drivers/${issue.driverId}`}>Driver profile</Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}