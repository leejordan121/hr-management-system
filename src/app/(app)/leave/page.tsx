import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import type { Holiday } from "@/lib/types/holiday";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { LeaveBalance, LeaveRequest, LeaveType } from "@/lib/types/leave";

import { MyLeaveManager } from "./my-leave-manager";

type LeaveRequestRow = LeaveRequest & { leave_types: { name: string } | null };
type LeaveBalanceRow = LeaveBalance & { leave_types: { name: string } | null };

export default async function LeavePage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const currentYear = new Date().getFullYear();

  const supabase = await createClient();
  const [{ data: leaveTypes }, { data: balances }, { data: requests }, { data: holidays }] =
    await Promise.all([
      supabase
        .from("leave_types")
        .select("*")
        .eq("company_id", profile.company_id)
        .eq("is_active", true)
        .order("name")
        .returns<LeaveType[]>(),
      supabase
        .from("leave_balances")
        .select("*, leave_types(name)")
        .eq("employee_id", profile.id)
        .eq("year", currentYear)
        .returns<LeaveBalanceRow[]>(),
      supabase
        .from("leave_requests")
        .select("*, leave_types(name)")
        .eq("employee_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(30)
        .returns<LeaveRequestRow[]>(),
      supabase
        .from("holidays")
        .select("date, is_recurring, branch_id, department_id")
        .eq("company_id", profile.company_id)
        .returns<Pick<Holiday, "date" | "is_recurring" | "branch_id" | "department_id">[]>(),
    ]);

  return (
    <>
      <SiteHeader title={t("/leave")} />
      <div className="flex-1 p-6">
        <MyLeaveManager
          leaveTypes={leaveTypes ?? []}
          balances={balances ?? []}
          requests={requests ?? []}
          currentYear={currentYear}
          holidays={holidays ?? []}
          employeeScope={{ branch_id: profile.branch_id, department_id: profile.department_id }}
        />
      </div>
    </>
  );
}
