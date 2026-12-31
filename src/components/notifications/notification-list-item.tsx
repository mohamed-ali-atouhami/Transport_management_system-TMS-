"use client";

import LocalDateTime from "@/components/LocalDateTime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Check, ExternalLink, Trash2 } from "lucide-react";

export type NotificationType = "SYSTEM" | "TRIP_UPDATE" | "SHIPMENT" | "PAYMENT" | "GENERAL";
export type NotificationStatus = "UNREAD" | "READ";

export type NotificationRow = {
  id: string;
  title: string;
  message: string;
  createdAt: Date | string;
  status: NotificationStatus;
  type: NotificationType;
  link?: string | null;
};

function getTypeBadgeVariant(
  type: NotificationType
): "default" | "secondary" | "destructive" | "outline" {
  switch (type) {
    case "SYSTEM":
      return "destructive";
    case "TRIP_UPDATE":
      return "default";
    case "SHIPMENT":
      return "secondary";
    case "PAYMENT":
      return "outline";
    default:
      return "outline";
  }
}

export type NotificationListItemProps = {
  notification: NotificationRow;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
  onClick: (notification: NotificationRow) => void;
};

export function NotificationListItem({
  notification,
  onMarkAsRead,
  onDelete,
  onClick,
}: NotificationListItemProps) {
  const unread = notification.status === "UNREAD";

  return (
    <Card
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        unread && "border-l-4 border-l-primary bg-primary/5"
      )}
      onClick={() => onClick(notification)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center gap-2">
              <h3 className="font-semibold">{notification.title}</h3>
              {unread && (
                <span
                  className="h-2 w-2 flex-shrink-0 rounded-full bg-primary"
                  aria-hidden
                />
              )}
              {unread && <span className="sr-only">Unread</span>}
              <Badge variant={getTypeBadgeVariant(notification.type)} className="text-xs">
                {notification.type.replace("_", " ")}
              </Badge>
            </div>
            <p className="mb-2 text-sm text-muted-foreground">{notification.message}</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <LocalDateTime value={notification.createdAt} relative />
              {notification.link && (
                <span className="flex items-center gap-1">
                  <ExternalLink className="h-3 w-3" aria-hidden />
                  Has link
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {unread && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onMarkAsRead(notification.id)}
              >
                <Check className="h-4 w-4" aria-hidden />
                <span className="sr-only">Mark as read</span>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => onDelete(notification.id)}>
              <Trash2 className="h-4 w-4" aria-hidden />
              <span className="sr-only">Delete notification</span>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}