import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { buildMonthCalendar } from "@/lib/calendar/build-month-calendar";
import { getMonthGridRange } from "@/lib/calendar/month-grid";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";
import type { CompanyEvent } from "@/lib/types/company-event";
import { PAYROLL_ELIGIBLE_STATUSES } from "@/lib/types/payroll";

import { CalendarManager } from "./calendar-manager";

type LeaveRow = {
  id: string;
  start_date: string;
  end_date: string;
  employee: { full_name: string | null; email: string } | null;
};

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const { year: yearParam, month: monthParam } = await searchParams;
  const today = new Date();
  const year = Number(yearParam) || today.getUTCFullYear();
  const month = Number(monthParam) || today.getUTCMonth() + 1;
  const { start: gridStart, end: gridEnd } = getMonthGridRange(year, month);

  const canManage = profile.role === "company_admin" || profile.role === "hr";
  const supabase = await createClient();

  const [
    { data: holidays },
    { data: companyEvents },
    { data: leaveRows },
    { data: profiles },
    { data: branches },
    { data: departments },
  ] = await Promise.all([
    supabase
      .from("holidays")
      .select("id, name, date, is_recurring, branch_id, department_id")
      .eq("company_id", profile.company_id),
    supabase
      .from("company_events")
      .select("*")
      .eq("company_id", profile.company_id)
      .gte("event_date", gridStart)
      .lte("event_date", gridEnd)
      .returns<CompanyEvent[]>(),
    supabase
      .from("leave_requests")
      .select("id, start_date, end_date, employee:profiles!leave_requests_employee_id_fkey(full_name, email)")
      .eq("company_id", profile.company_id)
      .eq("status", "approved")
      .lte("start_date", gridEnd)
      .gte("end_date", gridStart)
      .returns<LeaveRow[]>(),
    supabase
      .from("profiles")
      .select("id, full_name, date_of_birth, joining_date")
      .eq("company_id", profile.company_id)
      .in("employee_status", PAYROLL_ELIGIBLE_STATUSES),
    supabase
      .from("branches")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<Branch[]>(),
    supabase
      .from("departments")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<Department[]>(),
  ]);

  const leaveRequests = (leaveRows ?? []).map((row) => ({
    id: row.id,
    start_date: row.start_date,
    end_date: row.end_date,
    employee_name: row.employee?.full_name ?? row.employee?.email ?? "Someone",
  }));

  const entriesByDate = buildMonthCalendar({
    gridStart,
    gridEnd,
    holidays: holidays ?? [],
    companyEvents: companyEvents ?? [],
    leaveRequests,
    profiles: profiles ?? [],
    viewerScope: canManage ? null : { branch_id: profile.branch_id, department_id: profile.department_id },
  });

  return (
    <>
      <SiteHeader title={t("/calendar")} />
      <div className="flex-1 p-6">
        <CalendarManager
          year={year}
          month={month}
          entriesByDate={Object.fromEntries(entriesByDate)}
          companyEvents={companyEvents ?? []}
          branches={branches ?? []}
          departments={departments ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
