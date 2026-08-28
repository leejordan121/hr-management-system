import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { TimeEntry } from "@/lib/types/time-entry";

import { MyTimeEntriesManager } from "./my-time-entries-manager";

export type MyTimeEntryRow = TimeEntry & {
  task: { title: string } | null;
};

export type TaggableTask = { id: string; title: string };

export default async function TimeEntriesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: entries }, { data: tasks }] = await Promise.all([
    supabase
      .from("time_entries")
      .select("*, task:tasks(title)")
      .eq("employee_id", profile.id)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<MyTimeEntryRow[]>(),
    supabase
      .from("tasks")
      .select("id, title")
      .eq("assignee_id", profile.id)
      .order("title")
      .returns<TaggableTask[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/time-entries")} />
      <div className="flex-1 p-6">
        <MyTimeEntriesManager entries={entries ?? []} tasks={tasks ?? []} />
      </div>
    </>
  );
}
