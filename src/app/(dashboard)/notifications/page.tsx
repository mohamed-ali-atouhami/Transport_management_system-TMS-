"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} from "@/lib/actions/notification-management";
import { Bell, CheckCheck } from "lucide-react";
import { isToday, isYesterday, isThisWeek } from "date-fns";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { NOTIFICATIONS_PER_PAGE } from "@/lib/settings";
import Pagination from "@/components/admin/tables/Pagination";
import { hrefIfPagePastEnd, listPage } from "@/lib/list-query";
import {
  NotificationDateSections,
  type NotificationDateGroupKey,
} from "@/components/notifications/notification-date-sections";
import type {
  NotificationRow,
  NotificationStatus,
  NotificationType,
} from "@/components/notifications/notification-list-item";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<NotificationStatus | "ALL">("ALL");
  const [typeFilter, setTypeFilter] = useState<NotificationType | "ALL">("ALL");
  const [total, setTotal] = useState(0);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const page = listPage(searchParams.get("page") ?? undefined);

  const goToFirstPage = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    router.replace(`${pathname}?${params.toString()}`);
  };

  const fetchNotifications = async () => {
    setLoading(true);
    const filters: {
      page: number;
      limit: number;
      status?: NotificationStatus;
      type?: NotificationType;
    } = {
      page,
      limit: NOTIFICATIONS_PER_PAGE,
    };

    if (statusFilter !== "ALL") {
      filters.status = statusFilter;
    }

    if (typeFilter !== "ALL") {
      filters.type = typeFilter;
    }

    const result = await getNotifications(filters);
    if (result.success) {
      const totalCount = result.total || 0;
      const fixHref = hrefIfPagePastEnd(
        pathname,
        new URLSearchParams(searchParams.toString()),
        page,
        totalCount,
        NOTIFICATIONS_PER_PAGE,
      );
      if (fixHref) {
        router.replace(fixHref);
        setLoading(false);
        return;
      }
      setNotifications((result.data || []) as NotificationRow[]);
      setTotal(totalCount);
    } else {
      toast.error(result.error || "Failed to load notifications");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchNotifications();
  }, [statusFilter, typeFilter, page]);

  const handleMarkAsRead = async (notificationId: string) => {
    const result = await markAsRead(notificationId);
    if (result.success) {
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId ? { ...n, status: "READ" as NotificationStatus } : n
        )
      );
      toast.success("Notification marked as read");
    } else {
      toast.error(result.error || "Failed to mark notification as read");
    }
  };

  const handleMarkAllAsRead = async () => {
    const result = await markAllAsRead();
    if (result.success) {
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, status: "READ" as NotificationStatus }))
      );
      toast.success("All notifications marked as read");
      fetchNotifications();
    } else {
      toast.error(result.error || "Failed to mark all as read");
    }
  };

  const handleDelete = async (notificationId: string) => {
    const result = await deleteNotification(notificationId);
    if (result.success) {
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      setTotal((prev) => prev - 1);
      toast.success("Notification deleted");
    } else {
      toast.error(result.error || "Failed to delete notification");
    }
  };

  const handleNotificationClick = (notification: NotificationRow) => {
    if (notification.status === "UNREAD") {
      handleMarkAsRead(notification.id);
    }
    if (notification.link) {
      router.push(notification.link);
    }
  };

  const groupNotificationsByDate = (items: NotificationRow[]) => {
    const groups: Record<NotificationDateGroupKey, NotificationRow[]> = {
      today: [],
      yesterday: [],
      thisWeek: [],
      older: [],
    };

    items.forEach((notification) => {
      const date = new Date(notification.createdAt);
      if (isToday(date)) {
        groups.today.push(notification);
      } else if (isYesterday(date)) {
        groups.yesterday.push(notification);
      } else if (isThisWeek(date)) {
        groups.thisWeek.push(notification);
      } else {
        groups.older.push(notification);
      }
    });

    return groups;
  };

  const groupedNotifications = groupNotificationsByDate(notifications);

  return (
    <div className="container mx-auto space-y-6 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="mt-1 text-muted-foreground">Manage and view all your notifications</p>
        </div>
        <Button onClick={handleMarkAllAsRead} variant="outline">
          <CheckCheck className="mr-2 h-4 w-4" />
          Mark all as read
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <Label htmlFor="notification-status-filter" className="mb-2 block">
                Status
              </Label>
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  setStatusFilter(value as NotificationStatus | "ALL");
                  goToFirstPage();
                }}
              >
                <SelectTrigger id="notification-status-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="UNREAD">Unread</SelectItem>
                  <SelectItem value="READ">Read</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label htmlFor="notification-type-filter" className="mb-2 block">
                Type
              </Label>
              <Select
                value={typeFilter}
                onValueChange={(value) => {
                  setTypeFilter(value as NotificationType | "ALL");
                  goToFirstPage();
                }}
              >
                <SelectTrigger id="notification-type-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Types</SelectItem>
                  <SelectItem value="SYSTEM">System</SelectItem>
                  <SelectItem value="TRIP_UPDATE">Trip Update</SelectItem>
                  <SelectItem value="SHIPMENT">Shipment</SelectItem>
                  <SelectItem value="PAYMENT">Payment</SelectItem>
                  <SelectItem value="GENERAL">General</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Loading notifications...</p>
          </CardContent>
        </Card>
      ) : notifications.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Bell className="mx-auto mb-4 h-12 w-12 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">No notifications found</p>
          </CardContent>
        </Card>
      ) : (
        <NotificationDateSections
          groups={groupedNotifications}
          onMarkAsRead={handleMarkAsRead}
          onDelete={handleDelete}
          onClick={handleNotificationClick}
        />
      )}

      {!loading && total > 0 && (
        <Pagination page={page} totalCount={total} pageSize={NOTIFICATIONS_PER_PAGE} />
      )}
    </div>
  );
}