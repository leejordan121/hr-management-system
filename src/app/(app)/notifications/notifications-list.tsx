"use client";

import { Bell, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { NOTIFICATION_TYPE_LABELS, type Notification } from "@/lib/types/notification";

import { markAllNotificationsRead, markNotificationRead } from "./actions";

function formatDateTime(d: string): string {
  return new Date(d).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function NotificationsList({ notifications: initial }: { notifications: Notification[] }) {
  const [notifications, setNotifications] = useState(initial);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  function handleClick(notification: Notification) {
    if (!notification.is_read) {
      setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n)));
      startTransition(async () => {
        await markNotificationRead(notification.id);
      });
    }
    if (notification.link) router.push(notification.link);
  }

  function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    startTransition(async () => {
      await markAllNotificationsRead();
    });
  }

  return (
    <div className="space-y-4">
      {unreadCount > 0 && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" disabled={isPending} onClick={handleMarkAllRead}>
            <Check />
            Mark all read
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        {notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            description="Approvals, policy publishes, asset assignments, ticket activity, and announcements will show up here."
          />
        ) : (
          <ul className="divide-y">
            {notifications.map((notification) => (
              <li key={notification.id}>
                <button
                  type="button"
                  onClick={() => handleClick(notification)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent ${
                    notification.is_read ? "" : "bg-accent/40"
                  }`}
                >
                  {!notification.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
                  <div className={notification.is_read ? "flex-1 pl-4" : "flex-1"}>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{NOTIFICATION_TYPE_LABELS[notification.type]}</Badge>
                      <span className="text-xs text-muted-foreground">{formatDateTime(notification.created_at)}</span>
                    </div>
                    <p className={notification.is_read ? "text-sm text-muted-foreground" : "text-sm font-medium"}>
                      {notification.title}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
