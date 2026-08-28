"use client";

import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import type { Notification, NotificationType } from "@/lib/types/notification";

const POLL_INTERVAL_MS = 30_000;

function formatRelative(d: string): string {
  const diffMs = Date.now() - new Date(d).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const router = useRouter();
  const t = useTranslations("header");

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;

      const { data: preferences } = await supabase
        .from("notification_preferences")
        .select("muted_types")
        .eq("employee_id", user.id)
        .maybeSingle<{ muted_types: NotificationType[] }>();
      const mutedTypes = preferences?.muted_types ?? [];

      let listQuery = supabase
        .from("notifications")
        .select("*")
        .eq("recipient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);
      let countQuery = supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", user.id)
        .eq("is_read", false);
      if (mutedTypes.length > 0) {
        const exclusion = `(${mutedTypes.join(",")})`;
        listQuery = listQuery.not("type", "in", exclusion);
        countQuery = countQuery.not("type", "in", exclusion);
      }

      const [{ data }, { count }] = await Promise.all([listQuery, countQuery]);

      if (cancelled) return;
      setNotifications((data as Notification[]) ?? []);
      setUnreadCount(count ?? 0);
    }

    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  async function handleSelect(notification: Notification) {
    if (!notification.is_read) {
      const supabase = createClient();
      await supabase.from("notifications").update({ is_read: true }).eq("id", notification.id);
      setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    if (notification.link) router.push(notification.link);
  }

  async function handleMarkAllRead() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("notifications").update({ is_read: true }).eq("recipient_id", user.id).eq("is_read", false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="relative" />}>
        <Bell />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] text-destructive-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
        <span className="sr-only">{t("notifications")}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        {notifications.length === 0 ? (
          <div className="px-2 py-4 text-center text-sm text-muted-foreground">{t("noNotifications")}</div>
        ) : (
          notifications.map((notification) => (
            <DropdownMenuItem key={notification.id} onClick={() => handleSelect(notification)} className="flex-col items-start gap-0.5">
              <div className="flex w-full items-center gap-2">
                {!notification.is_read && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
                <span className={notification.is_read ? "text-sm text-muted-foreground" : "text-sm font-medium"}>
                  {notification.title}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">{formatRelative(notification.created_at)}</span>
            </DropdownMenuItem>
          ))
        )}
        <div className="flex items-center justify-between border-t px-2 py-1.5">
          <Button variant="ghost" size="sm" disabled={unreadCount === 0} onClick={handleMarkAllRead}>
            {t("markAllRead")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => router.push("/notifications")}>
            {t("viewAll")}
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
