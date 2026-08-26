"use client";

import { Bell, Check, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/empty-state";
import { NOTIFICATION_TYPE_LABELS, type Notification, type NotificationType } from "@/lib/types/notification";

import { markAllNotificationsRead, markNotificationRead, updateMutedNotificationTypes } from "./actions";

const PREFERENCE_GROUPS: { label: string; types: NotificationType[] }[] = [
  { label: "Approval decisions", types: ["approval_decision"] },
  { label: "Policy updates", types: ["policy_published"] },
  { label: "Asset assignments", types: ["asset_assigned"] },
  { label: "Helpdesk activity", types: ["ticket_message", "ticket_status_changed"] },
  { label: "Announcements", types: ["announcement"] },
];

function formatDateTime(d: string): string {
  return new Date(d).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function NotificationsList({
  notifications: initial,
  mutedTypes,
}: {
  notifications: Notification[];
  mutedTypes: NotificationType[];
}) {
  const [notifications, setNotifications] = useState(initial);
  const [isPending, startTransition] = useTransition();
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [muted, setMuted] = useState<Set<NotificationType>>(new Set(mutedTypes));
  const [syncedMutedTypes, setSyncedMutedTypes] = useState(mutedTypes);
  const router = useRouter();

  // router.refresh() after saving preferences re-fetches this page's server
  // data with the newly (un)muted list already applied -- sync it in here,
  // during render (the React-supported way to reset state when a prop
  // changes), rather than a useEffect, and rather than relying only on the
  // page-level `key` remount, which wasn't reliably picking up the reverse
  // (unmute) direction.
  if (mutedTypes !== syncedMutedTypes) {
    setSyncedMutedTypes(mutedTypes);
    setNotifications(initial);
    setMuted(new Set(mutedTypes));
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  function toggleGroup(types: NotificationType[]) {
    setMuted((prev) => {
      const next = new Set(prev);
      const currentlyShown = !types.every((t) => next.has(t));
      for (const t of types) {
        if (currentlyShown) next.add(t);
        else next.delete(t);
      }
      return next;
    });
  }

  function handleSavePreferences() {
    startTransition(async () => {
      const result = await updateMutedNotificationTypes(Array.from(muted));
      if ("error" in result) toast.error(result.error);
      else {
        toast.success("Preferences saved");
        setPreferencesOpen(false);
        // notifications/page.tsx keys this component on mutedTypes, so this
        // remounts it with the freshly-filtered server list once it lands.
        router.refresh();
      }
    });
  }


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
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => setPreferencesOpen(true)}>
          <Settings />
          Preferences
        </Button>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" disabled={isPending} onClick={handleMarkAllRead}>
            <Check />
            Mark all read
          </Button>
        )}
      </div>

      <Dialog
        open={preferencesOpen}
        onOpenChange={(open) => {
          if (!open) setMuted(new Set(mutedTypes));
          setPreferencesOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Notification preferences</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Choose which kinds of notifications you want to see. Unchecking a category hides it here and from the
            notification bell -- it won&apos;t affect anyone else.
          </p>
          <div className="space-y-3">
            {PREFERENCE_GROUPS.map((group) => {
              const checked = !group.types.every((t) => muted.has(t));
              return (
                <button
                  key={group.label}
                  type="button"
                  onClick={() => toggleGroup(group.types)}
                  className="flex w-full items-center gap-2 text-left text-sm"
                >
                  <Checkbox checked={checked} className="pointer-events-none" />
                  {group.label}
                </button>
              );
            })}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setMuted(new Set(mutedTypes));
                setPreferencesOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleSavePreferences} disabled={isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
