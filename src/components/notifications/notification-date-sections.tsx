import { NotificationListItem, type NotificationListItemProps } from "./notification-list-item";

export const NOTIFICATION_DATE_GROUP_ORDER = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "thisWeek", label: "This Week" },
  { key: "older", label: "Older" },
] as const;

export type NotificationDateGroupKey = (typeof NOTIFICATION_DATE_GROUP_ORDER)[number]["key"];

type GroupedNotifications = Record<NotificationDateGroupKey, NotificationListItemProps["notification"][]>;

type NotificationDateSectionsProps = {
  groups: GroupedNotifications;
  onMarkAsRead: NotificationListItemProps["onMarkAsRead"];
  onDelete: NotificationListItemProps["onDelete"];
  onClick: NotificationListItemProps["onClick"];
};

export function NotificationDateSections({
  groups,
  onMarkAsRead,
  onDelete,
  onClick,
}: NotificationDateSectionsProps) {
  return (
    <div className="space-y-6">
      {NOTIFICATION_DATE_GROUP_ORDER.map(({ key, label }) => {
        const items = groups[key];
        if (items.length === 0) return null;
        const headingId = `notification-group-${key}`;
        return (
          <section key={key} aria-labelledby={headingId}>
            <h2 id={headingId} className="mb-3 text-lg font-semibold">
              {label}
            </h2>
            <ul className="space-y-2">
              {items.map((notification) => (
                <li key={notification.id}>
                  <NotificationListItem
                    notification={notification}
                    onMarkAsRead={onMarkAsRead}
                    onDelete={onDelete}
                    onClick={onClick}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}