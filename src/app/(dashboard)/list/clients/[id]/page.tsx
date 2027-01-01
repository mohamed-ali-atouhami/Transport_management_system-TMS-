import { requirePageActor } from "@/lib/auth/rbac";
import { canViewClientProfile } from "@/lib/auth/policies";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { DetailShortcutLink } from "@/components/dashboard/detail-shortcut-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Building2,
  MapPin,
  FileText,
  Package,
  Clock,
  CheckCircle,
  XCircle,
  DollarSign,
  ExternalLink,
  MoreVertical,
} from "lucide-react";
import { format } from "date-fns";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import EditClientButton from "./EditClientButton";
import EditMyClientProfileButton from "./EditMyClientProfileButton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCurrency } from "@/lib/display/format";

interface Props {
  params: Promise<{ id: string }>;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default async function ClientDetailPage({ params }: Props) {
  const actor = await requirePageActor(["admin", "client"]);
  const { id } = await params;

  if (!canViewClientProfile(actor, id)) {
    notFound();
  }

  const isAdmin = actor.role === "admin";
  const isClient = actor.role === "client";

  // Fetch client with all related data
  const client = await prisma.clientProfile.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          image: true,
        },
      },
      shipments: {
        include: {
          trip: {
            select: {
              id: true,
              departure: true,
              destination: true,
              dateStart: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
      _count: {
        select: {
          shipments: true,
        },
      },
    },
  });

  if (!client) {
    notFound();
  }

  // Calculate statistics
  const totalShipments = client.shipments.length;
  const activeShipments = client.shipments.filter(
    (shipment) => shipment.status === "PENDING" || shipment.status === "ASSIGNED" || shipment.status === "IN_TRANSIT"
  ).length;
  const deliveredShipments = client.shipments.filter(
    (shipment) => shipment.status === "DELIVERED"
  ).length;
  const cancelledShipments = client.shipments.filter(
    (shipment) => shipment.status === "CANCELLED"
  ).length;
  const totalRevenue = client.shipments.reduce(
    (sum, shipment) => (shipment.status === "CANCELLED" ? sum : sum + Number(shipment.price)),
    0
  );

  // Prepare client data for forms
  const clientData = {
    id: client.id,
    userId: client.userId,
    companyName: client.companyName,
    address: client.address,
    vatNumber: client.vatNumber,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {isAdmin && (
            <Link href="/list/clients">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Clients
              </Button>
            </Link>
          )}
          {isClient && (
            <Link href="/client">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Dashboard
              </Button>
            </Link>
          )}
          <div>
            <h1 className="text-3xl font-bold">Client Details</h1>
            <p className="text-muted-foreground mt-1">Client ID: {client.id.slice(0, 8)}</p>
          </div>
        </div>
        {isClient && (
          <div className="flex items-center gap-2">
            <EditMyClientProfileButton
              initial={{
                address: client.address,
                phone: client.user.phone,
                email: client.user.email,
                companyName: client.companyName,
              }}
            />
            <Button variant="outline" size="sm" asChild>
              <Link href="/client/profile">Full profile editor</Link>
            </Button>
          </div>
        )}
        {isAdmin && (
          <div className="flex items-center gap-2">
            <EditClientButton clientData={clientData} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/list/shipments?clientId=${client.id}`}>
                    <Package className="mr-2 h-4 w-4" />
                    View All Shipments
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <div className="flex-1 p-4 flex flex-col gap-4 xl:flex-row">
        {/* Left Side - Main Content (2/3 width) */}
        <div className="w-full xl:w-2/3">
          {/* Top Section */}
          <div className="flex flex-col gap-4 lg:flex-row">
            {/* Left - Client Profile Card */}
            <Card className="flex-1 lg:w-2/3">
              <CardContent className="p-6">
                {/* First Row: Avatar and Name */}
                <div className="flex items-center gap-4 mb-6 pb-6 border-b">
                  <div className="relative">
                    <Avatar className="w-32 h-32 border-4 border-purple-100 shadow-md">
                      {client.user.image && (
                        <AvatarImage src={client.user.image} alt={client.user.name} />
                      )}
                      <AvatarFallback className="text-2xl bg-gradient-to-br from-purple-500 to-purple-700 text-white">
                        {getInitials(client.user.name)}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="flex-1">
                    <p className="text-2xl font-bold text-foreground">
                      {client.user.name}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">{client.companyName}</p>
                  </div>
                </div>

                {/* Second Row: Other Details */}
                <div className="space-y-1">
                  <div className="flex items-center gap-3 py-1">
                    <Building2 className="w-4 h-4 text-purple-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-muted-foreground">Company: </span>
                      <span className="text-xs font-medium text-foreground pl-2">{client.companyName}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 py-1">
                    <MapPin className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-muted-foreground">Address: </span>
                      <span className="text-xs font-medium text-foreground break-words pl-2">{client.address}</span>
                    </div>
                  </div>

                  {client.vatNumber && (
                    <div className="flex items-center gap-3 py-1">
                      <FileText className="w-4 h-4 text-green-600 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="text-xs text-muted-foreground">VAT Number: </span>
                        <span className="text-xs font-medium text-foreground pl-2">{client.vatNumber}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3 py-1">
                    <Mail className="w-4 h-4 text-purple-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-muted-foreground">Email: </span>
                      <span className="text-xs font-medium text-foreground break-words pl-2">{client.user.email || "--"}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 py-1">
                    <Phone className="w-4 h-4 text-orange-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-muted-foreground">Phone: </span>
                      <span className="text-sm font-medium text-foreground pl-2">{client.user.phone || "--"}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Right - Stat Cards */}
            <div className="flex-1 flex gap-4 justify-between flex-wrap">
              {/* Total Shipments Card */}
              <div className="rounded-md border bg-card p-4 flex gap-4 w-full md:w-[48%] lg:w-[45%] xl:w-[47%]">
                <div className="flex items-center gap-2">
                  <Package className="w-6 h-6 text-blue-500" />
                  <div>
                    <p className="text-xl font-semibold">{totalShipments}</p>
                    <span className="text-sm text-muted-foreground">Total Shipments</span>
                  </div>
                </div>
              </div>

              {/* Active Shipments Card */}
              <div className="rounded-md border bg-card p-4 flex gap-4 w-full md:w-[48%] lg:w-[45%] xl:w-[47%]">
                <div className="flex items-center gap-2">
                  <Clock className="w-6 h-6 text-yellow-500" />
                  <div>
                    <p className="text-xl font-semibold">{activeShipments}</p>
                    <span className="text-sm text-muted-foreground">Active Shipments</span>
                  </div>
                </div>
              </div>

              {/* Delivered Shipments Card */}
              <div className="rounded-md border bg-card p-4 flex gap-4 w-full md:w-[48%] lg:w-[45%] xl:w-[47%]">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-6 h-6 text-green-500" />
                  <div>
                    <p className="text-xl font-semibold">{deliveredShipments}</p>
                    <span className="text-sm text-muted-foreground">Delivered</span>
                  </div>
                </div>
              </div>

              {/* Total Revenue Card */}
              <div className="rounded-md border bg-card p-4 flex gap-4 w-full md:w-[48%] lg:w-[45%] xl:w-[47%]">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-6 h-6 text-green-500" />
                  <div>
                    <p className="text-xl font-semibold">{formatCurrency(totalRevenue)}</p>
                    <span className="text-sm text-muted-foreground">Total Revenue</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom - Shipments List */}
          <div className="mt-4 rounded-md border bg-card p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Client&apos;s Shipments</h2>
              <Link href={`/list/shipments?clientId=${client.id}`}>
                <Button variant="outline" size="sm">
                  View All Shipments
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
            {client.shipments.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No shipments for this client</p>
            ) : (
              <div className="space-y-3">
                {client.shipments.slice(0, 10).map((shipment) => (
                  <div
                    key={shipment.id}
                    className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Package className="h-4 w-4 text-muted-foreground" />
                          <span className="font-semibold">{shipment.trackingNumber}</span>
                          <StatusBadge
                            domain="shipment"
                            value={shipment.status}
                            className="text-xs"
                          />
                        </div>
                        <p className="text-sm text-muted-foreground mb-1">{shipment.description}</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-muted-foreground">
                          <div>
                            <span className="font-medium">Price:</span> {formatCurrency(Number(shipment.price))}
                          </div>
                          <div>
                            <span className="font-medium">Created:</span>{" "}
                            {format(new Date(shipment.createdAt), "MMM d, yyyy")}
                          </div>
                          {shipment.trip && (
                            <div>
                              <span className="font-medium">Trip:</span> {shipment.trip.departure} → {shipment.trip.destination}
                            </div>
                          )}
                          <div>
                            <span className="font-medium">Priority:</span> {shipment.priority}
                          </div>
                        </div>
                      </div>
                      <Link href={`/list/shipments/${shipment.id}`}>
                        <Button variant="ghost" size="sm">
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
                {client.shipments.length > 10 && (
                  <div className="text-center pt-2">
                    <Link href={`/list/shipments?clientId=${client.id}`}>
                      <Button variant="outline" size="sm">
                        View All {client.shipments.length} Shipments
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Side - Sidebar (1/3 width) */}
        <div className="w-full xl:w-1/3 flex flex-col gap-4">
          {/* Shortcuts */}
          <Card>
            <CardHeader>
              <CardTitle>Shortcuts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                <DetailShortcutLink tone="blue" href={`/list/shipments?clientId=${client.id}`}>
                  <Package className="mr-1 inline h-4 w-4" />
                  All Shipments
                </DetailShortcutLink>
                <DetailShortcutLink
                  tone="amber"
                  href={`/list/shipments?clientId=${client.id}&status=PENDING`}
                >
                  <Clock className="mr-1 inline h-4 w-4" />
                  Pending
                </DetailShortcutLink>
                <DetailShortcutLink
                  tone="purple"
                  href={`/list/shipments?clientId=${client.id}&status=IN_TRANSIT`}
                >
                  <Package className="mr-1 inline h-4 w-4" />
                  In Transit
                </DetailShortcutLink>
                <DetailShortcutLink
                  tone="green"
                  href={`/list/shipments?clientId=${client.id}&status=DELIVERED`}
                >
                  <CheckCircle className="mr-1 inline h-4 w-4" />
                  Delivered
                </DetailShortcutLink>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Shipments</p>
                <p className="text-xl font-semibold">{totalShipments}</p>
              </div>
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-1">Total Revenue</p>
                <p className="text-xl font-semibold">{formatCurrency(totalRevenue)}</p>
              </div>
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-1">Company Name</p>
                <p className="font-medium">{client.companyName}</p>
              </div>
              {client.vatNumber && (
                <div className="border-t pt-4">
                  <p className="text-sm text-muted-foreground mb-1">VAT Number</p>
                  <p className="font-medium">{client.vatNumber}</p>
                </div>
              )}
              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground mb-1">Member Since</p>
                <p className="font-medium">
                  {format(new Date(client.createdAt), "MMM d, yyyy")}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

