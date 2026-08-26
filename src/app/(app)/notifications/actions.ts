"use server";

import { refresh, revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { NotificationType } from "@/lib/types/notification";

export type ActionResult = { error: string } | { success: true };

export async function markNotificationRead(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/notifications");
  refresh();
  return { success: true };
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("recipient_id", profile.id)
    .eq("is_read", false);
  if (error) return { error: error.message };

  revalidatePath("/notifications");
  refresh();
  return { success: true };
}

export async function updateMutedNotificationTypes(mutedTypes: NotificationType[]): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || !profile.company_id) return { error: "Not signed in." };

  const supabase = await createClient();
  const { error } = await supabase.from("notification_preferences").upsert(
    {
      employee_id: profile.id,
      company_id: profile.company_id,
      muted_types: mutedTypes,
    },
    { onConflict: "employee_id" },
  );
  if (error) return { error: error.message };

  revalidatePath("/notifications");
  refresh();
  return { success: true };
}
