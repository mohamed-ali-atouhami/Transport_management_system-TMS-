"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { Package, MapPin, ArrowRight, Clock } from "lucide-react";
import Link from "next/link";
import LocalDateTime from "@/components/LocalDateTime";

type RecentShipment = {
  id: string;
  trackingNumber: string;
  status: "PENDING" | "ASSIGNED" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED";
  description: string;
  pickupAddress: string;
  deliveryAddress: string;
  createdAt: Date;
  deliveryDate: Date | null;
};

interface RecentShipmentsCardProps {
  shipments: RecentShipment[];
}

export default function RecentShipmentsCard({ shipments }: RecentShipmentsCardProps) {
  if (shipments.length === 0) {
    return (
      <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-purple-600" />
            Recent Shipments
          </CardTitle>
          <CardDescription>Your shipment history</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">No shipments yet</p>
            <p className="text-xs mt-1">Request a shipment to get started</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-purple-600" />
              Recent Shipments
            </CardTitle>
            <CardDescription>Your shipment history ({shipments.length})</CardDescription>
          </div>
          <Link href="/list/shipments">
            <Button variant="ghost" size="sm">
              View All
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {shipments.slice(0, 5).map((shipment) => (
            <Link
              key={shipment.id}
              href={`/list/shipments/${shipment.id}`}
              className="group block rounded-lg border bg-card p-4 transition-all hover:border-purple-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <StatusBadge domain="shipment" value={shipment.status} />
                    <span className="text-xs text-muted-foreground font-mono">
                      {shipment.trackingNumber}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      <LocalDateTime value={shipment.createdAt} withTime={false} />
                    </span>
                  </div>
                  <p className="mb-1 line-clamp-1 text-sm font-medium text-foreground">
                    {shipment.description}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    <span className="truncate">
                      {shipment.pickupAddress} → {shipment.deliveryAddress}
                    </span>
                  </div>
                  {shipment.deliveryDate && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                      <Clock className="h-3 w-3" />
                      <span>
                        {shipment.status === "DELIVERED" ? "Delivered" : "Delivery"}:{" "}
                        <LocalDateTime value={shipment.deliveryDate} withTime={false} />
                      </span>
                    </div>
                  )}
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-purple-600 transition-colors flex-shrink-0 mt-1" />
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

