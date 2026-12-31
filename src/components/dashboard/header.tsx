"use client";

import dynamic from "next/dynamic";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { DashboardBreadcrumb } from "@/components/dashboard/dashboard-breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeModeToggle } from "@/components/theme-mode-toggle";

const UserButton = dynamic(
  () => import("@clerk/nextjs").then((mod) => mod.UserButton),
  {
    ssr: false,
    loading: () => (
      <div
        className="size-8 shrink-0 animate-pulse rounded-full bg-muted"
        aria-hidden
      />
    ),
  }
);

export function Header() {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <DashboardBreadcrumb />
      <div className="ml-auto flex items-center gap-2">
        <ThemeModeToggle />
        <NotificationBell />
        <UserButton />
      </div>
    </header>
  );
}