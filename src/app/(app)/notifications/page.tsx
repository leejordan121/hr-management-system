import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Notification, NotificationType } from "@/lib/types/notification";

import { NotificationsList } from "./notifications-list";

export default async function NotificationsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const { data: preferences } = await supabase
    .from("notification_preferences")
    .select("muted_types")
    .eq("employee_id", profile.id)
    .maybeSingle<{ muted_types: NotificationType[] }>();
  const mutedTypes = preferences?.muted_types ?? [];

  let query = supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (mutedTypes.length > 0) {
    query = query.not("type", "in", `(${mutedTypes.join(",")})`);
  }
  const { data: notifications } = await query.returns<Notification[]>();

  return (
    <>
      <SiteHeader title={t("/notifications")} />
      <div className="flex-1 p-6">
        <NotificationsList notifications={notifications ?? []} mutedTypes={mutedTypes} />
      </div>
    </>
  );
}
