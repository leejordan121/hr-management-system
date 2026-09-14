import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";

import type { ShiftRequestRow } from "../page";
import { ShiftRequestsReviewManager } from "./shift-requests-review-manager";

export default async function ShiftRequestsReviewPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("shift_change_requests")
    .select(
      "*, employee:profiles!shift_change_requests_employee_id_fkey(full_name, email, employee_number), current_shift:shifts!shift_change_requests_current_shift_id_fkey(name), requested_shift:shifts!shift_change_requests_requested_shift_id_fkey(name), requester:profiles!shift_change_requests_requested_by_fkey(full_name, email)",
    )
    .eq("company_id", profile.company_id)
    .order("status", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<(ShiftRequestRow & {
      employee: (ShiftRequestRow["employee"] & { employee_number: string | null }) | null;
      requester: { full_name: string | null; email: string } | null;
    })[]>();

  return (
    <>
      <SiteHeader title={t("/shift-requests/review")} />
      <div className="flex-1 p-6">
        <ShiftRequestsReviewManager requests={requests ?? []} />
      </div>
    </>
  );
}
