import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceRecord } from "@/lib/types/attendance";
import type { Employee } from "@/lib/types/employee";

import { TeamAttendanceManager } from "./team-attendance-manager";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default async function TeamAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const t = await getTranslations("pageTitles");
  const { date } = await searchParams;
  const selectedDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayStr();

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

  const canEdit = profile.role === "company_admin" || profile.role === "hr";

  const supabase = await createClient();
  // Managers only get their own direct reports, not the whole roster --
  // matches what managers_view_reports_attendance already lets them see for
  // the attendance rows themselves, this just scopes the employee list to
  // match instead of listing everyone with mostly-blank rows.
  let employeesQuery = supabase
    .from("profiles")
    .select("*")
    .eq("company_id", profile.company_id);
  if (!canEdit) {
    employeesQuery = employeesQuery.eq("manager_id", profile.id);
  }

  const [{ data: employees }, { data: records }] = await Promise.all([
    employeesQuery.order("full_name").returns<Employee[]>(),
    supabase
      .from("attendance")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("date", selectedDate)
      .returns<AttendanceRecord[]>(),
  ]);

  return (
    <>
      <SiteHeader title={t("/attendance/team")} />
      <div className="flex-1 p-6">
        <TeamAttendanceManager
          date={selectedDate}
          employees={employees ?? []}
          records={records ?? []}
          canEdit={canEdit}
        />
      </div>
    </>
  );
}
