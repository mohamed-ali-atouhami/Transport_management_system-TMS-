"use client";

import { StatsCard, type StatsCardAccent } from "@/components/dashboard/stats-card";
import { Calendar, CheckCircle2, Clock, TrendingUp, type LucideIcon } from "lucide-react";

interface DriverStatsCardsProps {
  totalTrips: number;
  activeTrips: number;
  completedTrips: number;
  tripsThisMonth: number;
}

export default function DriverStatsCards({
  totalTrips,
  activeTrips,
  completedTrips,
  tripsThisMonth,
}: DriverStatsCardsProps) {
  const stats: {
    title: string;
    value: number;
    description: string;
    icon: LucideIcon;
    accent: StatsCardAccent;
  }[] = [
    {
      title: "Total Trips",
      value: totalTrips,
      description: "All time",
      icon: Calendar,
      accent: "blue",
    },
    {
      title: "Active Trips",
      value: activeTrips,
      description: "Planned or ongoing",
      icon: Clock,
      accent: "orange",
    },
    {
      title: "Completed",
      value: completedTrips,
      description: "Successfully finished",
      icon: CheckCircle2,
      accent: "green",
    },
    {
      title: "This Month",
      value: tripsThisMonth,
      description: "Trips in current month",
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