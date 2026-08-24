import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Notification } from "@/lib/types/notification";

import { NotificationsList } from "./notifications-list";

export default async function NotificationsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<Notification[]>();

  return (
    <>
      <SiteHeader title="Notifications" />
      <div className="flex-1 p-6">
        <NotificationsList notifications={notifications ?? []} />
      </div>
    </>
  );
}
