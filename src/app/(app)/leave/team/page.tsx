import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { LeaveRequest } from "@/lib/types/leave";

import { TeamLeaveManager } from "./team-leave-manager";

type TeamLeaveRequestRow = LeaveRequest & {
  leave_types: { name: string } | null;
  profiles: { full_name: string | null; email: string; employee_number: string | null } | null;
};

export default async function TeamLeavePage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  // RLS narrows this to the caller's own reports for a manager, and to the
  // whole company for admin/HR — no extra filtering needed here.
  const { data: requests } = await supabase
    .from("leave_requests")
    .select(
      "*, leave_types(name), profiles!leave_requests_employee_id_fkey(full_name, email, employee_number)",
    )
    .eq("company_id", profile.company_id)
    .order("status", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<TeamLeaveRequestRow[]>();

  return (
    <>
      <SiteHeader title={t("/leave/team")} />
      <div className="flex-1 p-6">
        <TeamLeaveManager requests={requests ?? []} />
      </div>
    </>
  );
}
