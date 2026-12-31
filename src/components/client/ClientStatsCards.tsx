"use client";

import { StatsCard, type StatsCardAccent } from "@/components/dashboard/stats-card";
import { Package, Clock, CheckCircle2, TrendingUp, type LucideIcon } from "lucide-react";

interface ClientStatsCardsProps {
  totalShipments: number;
  activeShipments: number;
  deliveredShipments: number;
  shipmentsThisMonth: number;
}

export default function ClientStatsCards({
  totalShipments,
  activeShipments,
  deliveredShipments,
  shipmentsThisMonth,
}: ClientStatsCardsProps) {
  const stats: {
    title: string;
    value: number;
    description: string;
    icon: LucideIcon;
    accent: StatsCardAccent;
  }[] = [
    {
      title: "Total Shipments",
      value: totalShipments,
      description: "All time",
      icon: Package,
      accent: "blue",
    },
    {
      title: "Active Shipments",
      value: activeShipments,
      description: "Pending, assigned, or in transit",
      icon: Clock,
      accent: "orange",
    },
    {
      title: "Delivered",
      value: deliveredShipments,
      description: "Successfully completed",
      icon: CheckCircle2,
      accent: "green",
    },
    {
      title: "This Month",
      value: shipmentsThisMonth,
      description: "Shipments in current month",
      icon: TrendingUp,
      accent: "purple",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <StatsCard key={stat.title} {...stat} />
      ))}
    </div>
  );
}