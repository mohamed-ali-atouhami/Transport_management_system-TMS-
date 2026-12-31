"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { MapPin, Package, Truck, Clock, ArrowRight } from "lucide-react";
import Link from "next/link";
import LocalDateTime from "@/components/LocalDateTime";

type ActiveShipment = {
  id: string;
  trackingNumber: string;
  status: "PENDING" | "ASSIGNED" | "IN_TRANSIT";
  description: string;
  pickupAddress: string;
  deliveryAddress: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  pickupDate: Date | null;
  deliveryDate: Date | null;
  trip: {
    id: string;
    departure: string;
    destination: string;
    status: string;
    vehicle: {
      plateNumber: string;
    };
    driver: {
      user: {
        name: string;
      };
    } | null;
  } | null;
};

interface ActiveShipmentsCardProps {
  shipments: ActiveShipment[];
}

export default function ActiveShipmentsCard({ shipments }: ActiveShipmentsCardProps) {
  if (shipments.length === 0) {
    return (
      <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-blue-600" />
            Active Shipments
          </CardTitle>
          <CardDescription>Your shipments in progress</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">No active shipments at the moment</p>
            <p className="text-xs mt-1">Request a new shipment to get started</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-card shadow-lg">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600" />
              Active Shipments
            </CardTitle>
            <CardDescription>Your shipments in progress ({shipments.length})</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {shipments.map((shipment) => (
          <Link
            key={shipment.id}
            href={`/list/shipments/${shipment.id}`}
            className="group block rounded-lg border bg-card p-4 transition-all hover:border-blue-300 hover:shadow-md"
          >
            <div className="space-y-3">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <StatusBadge domain="shipment" value={shipment.status} />
                    <StatusBadge domain="priority" value={shipment.priority} />
                    <span className="text-xs text-muted-foreground font-mono">
                      {shipment.trackingNumber}
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm font-medium text-foreground">
                    {shipment.description}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-blue-600 transition-colors flex-shrink-0" />
              </div>

              {/* Route */}
              <div className="space-y-2">
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="h-3.5 w-3.5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <span className="font-medium text-foreground">Pickup:</span>
                    <span className="ml-1 block truncate text-muted-foreground">{shipment.pickupAddress}</span>
                  </div>
                </div>
                <div className="flex items-center justify-center py-1">
                  <div className="h-4 w-0.5 bg-blue-300"></div>
                </div>
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="h-3.5 w-3.5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <span className="font-medium text-foreground">Delivery:</span>
                    <span className="ml-1 block truncate text-muted-foreground">{shipment.deliveryAddress}</span>
                  </div>
                </div>
              </div>

              {/* Trip Info (if assigned) */}
              {shipment.trip && (
                <div className="space-y-1.5 border-t border-border pt-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Truck className="h-3 w-3" />
                    <span>
                      Assigned to trip: {shipment.trip.departure} → {shipment.trip.destination}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Vehicle: {shipment.trip.vehicle.plateNumber}</span>
                    {shipment.trip.driver?.user && (
                      <span>• Driver: {shipment.trip.driver.user.name}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Dates */}
              <div className="flex items-center gap-4 border-t border-border pt-2 text-xs text-muted-foreground">
                {shipment.pickupDate && (
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden />
                    <span>
                      Pickup: <LocalDateTime value={shipment.pickupDate} withTime={false} />
                    </span>
                  </div>
                )}
                {shipment.deliveryDate && (
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden />
                    <span>
                      Delivery: <LocalDateTime value={shipment.deliveryDate} withTime={false} />
                    </span>
                  </div>
                )}
              </div>
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

