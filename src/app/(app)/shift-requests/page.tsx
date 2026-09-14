import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Employee } from "@/lib/types/employee";
import type { Shift } from "@/lib/types/shift";
import type { ShiftChangeRequest } from "@/lib/types/shift-assignment";

import { ShiftRequestsManager } from "./shift-requests-manager";

export type ShiftRequestRow = ShiftChangeRequest & {
  employee: { full_name: string | null; email: string } | null;
  current_shift: { name: string } | null;
  requested_shift: { name: string } | null;
};

export default async function ShiftRequestsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  // Admin/hr have nothing to do on the manager self-service view (they
  // rarely have direct reports and never submit these) -- send them
  // straight to the review queue instead of a dead-end empty page.
  if (profile.role === "company_admin" || profile.role === "hr") redirect("/shift-requests/review");
  if (profile.role !== "manager") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();

  const [{ data: reports }, { data: shifts }, { data: requests }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("manager_id", profile.id)
      .order("full_name")
      .returns<Employee[]>(),
    supabase
      .from("shifts")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("is_active", true)
      .order("name")
      .returns<Shift[]>(),
    supabase
      .from("shift_change_requests")
      .select(
        "*, employee:profiles!shift_change_requests_employee_id_fkey(full_name, email), current_shift:shifts!shift_change_requests_current_shift_id_fkey(name), requested_shift:shifts!shift_change_requests_requested_shift_id_fkey(name)",
      )
      .eq("requested_by", profile.id)
      .order("created_at", { ascending: false })
      .returns<ShiftRequestRow[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/shift-requests")} />
      <div className="flex-1 p-6">
        <ShiftRequestsManager reports={reports ?? []} shifts={shifts ?? []} requests={requests ?? []} />
      </div>
    </>
  );
}
