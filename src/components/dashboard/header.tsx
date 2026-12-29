"use client";

import { UserButton } from "@clerk/nextjs";
import { NotificationBell } from "@/components/dashboard/NotificationBell";

export function Header() {
  return (
    <header className="flex h-16 items-center justify-end border-b bg-background px-6">
      <div className="flex items-center gap-4">
        <NotificationBell />
        <UserButton />
      </div>
    </header>
  );
}

