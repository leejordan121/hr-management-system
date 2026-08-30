import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { TimeEntry } from "@/lib/types/time-entry";

import { TimeEntriesReviewManager } from "./time-entries-review-manager";

export type ReviewTimeEntryRow = TimeEntry & {
  employee: { full_name: string | null; email: string; employee_number: string | null } | null;
  task: { title: string } | null;
};

export default async function TimeEntriesReviewPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: entries } = await supabase
    .from("time_entries")
    .select(
      "*, employee:profiles!time_entries_employee_id_fkey(full_name, email, employee_number), task:tasks(title)",
    )
    .eq("company_id", profile.company_id)
    .order("status", { ascending: true })
    .order("entry_date", { ascending: false })
    .returns<ReviewTimeEntryRow[]>();

  return (
    <>
      <SiteHeader title={t("/time-entries/review")} />
      <div className="flex-1 p-6">
        <TimeEntriesReviewManager entries={entries ?? []} />
      </div>
    </>
  );
}
