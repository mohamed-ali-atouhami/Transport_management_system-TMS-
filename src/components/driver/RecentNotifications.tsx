"use client";

import LocalDateTime from "@/components/LocalDateTime";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Bell, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface RecentNotificationsProps {
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    createdAt: Date;
    read: boolean;
  }>;
}

export default function RecentNotifications({ notifications }: RecentNotificationsProps) {
  if (notifications.length === 0) {
    return (
      <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-purple-600" />
            Recent Notifications
          </CardTitle>
          <CardDescription>Your latest updates</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Bell className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">No notifications yet</p>
            <p className="text-xs mt-1">You'll see updates here when you have new trips or messages</p>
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
              <Bell className="h-5 w-5 text-purple-600" />
              Recent Notifications
            </CardTitle>
            <CardDescription>Your latest updates ({notifications.length})</CardDescription>
          </div>
          <Link href="/notifications">
            <Button variant="ghost" size="sm">
              View All
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {notifications.slice(0, 5).map((notification) => (
            <div
              key={notification.id}
              className={cn(
                "rounded-lg border bg-card p-3 transition-all",
                !notification.read
                  ? "border-purple-300 bg-purple-50/50 shadow-sm"
                  : "border-border"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-foreground">{notification.title}</h4>
                    {!notification.read && (
                      <>
                        <span
                          className="h-2 w-2 flex-shrink-0 rounded-full bg-purple-600"
                          aria-hidden
                        />
                        <span className="sr-only">Unread</span>
                      </>
                    )}
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{notification.message}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <LocalDateTime value={notification.createdAt} />
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

