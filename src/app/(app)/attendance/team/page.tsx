import { redirect } from "next/navigation";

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
  const { date } = await searchParams;
  const selectedDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayStr();

  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: employees }, { data: records }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("full_name")
      .returns<Employee[]>(),
    supabase
      .from("attendance")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("date", selectedDate)
      .returns<AttendanceRecord[]>(),
  ]);

  return (
    <>
      <SiteHeader title="Team Attendance" />
      <div className="flex-1 p-6">
        <TeamAttendanceManager
          date={selectedDate}
          employees={employees ?? []}
          records={records ?? []}
        />
      </div>
    </>
  );
}
