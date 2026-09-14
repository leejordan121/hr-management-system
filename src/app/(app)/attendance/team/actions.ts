"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCompanyTimezone, zonedTimeToUtcIso } from "@/lib/company/timezone";
import { createClient } from "@/lib/supabase/server";
import { attendanceEntrySchema } from "@/lib/validations/attendance";

export type ActionResult = { error: string } | { success: true };

// Interpreted in the company's own timezone, not the server's (Vercel runs
// in UTC) -- an HR-corrected "09:15" must produce the same stored instant
// as an employee's real 09:15 check-in, or the two would be judged
// differently by the late-deduction engine for the same wall-clock time.
function toTimestamp(date: string, time: string | undefined, timezone: string) {
  if (!time) return null;
  return zonedTimeToUtcIso(date, time, timezone);
}

export async function upsertAttendanceEntry(
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = attendanceEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  if (data.check_in && data.check_out && data.check_out <= data.check_in) {
    return { error: "Check-out must be after check-in." };
  }
  if (data.break_start && data.break_end && data.break_end <= data.break_start) {
    return { error: "Break end must be after break start." };
  }

  const supabase = await createClient();
  const timezone = await getCompanyTimezone(supabase, check.companyId);
  const { error } = await supabase.from("attendance").upsert(
    {
      company_id: check.companyId,
      employee_id: data.employee_id,
      date: data.date,
      check_in: toTimestamp(data.date, data.check_in, timezone),
      check_out: toTimestamp(data.date, data.check_out, timezone),
      break_start: toTimestamp(data.date, data.break_start, timezone),
      break_end: toTimestamp(data.date, data.break_end, timezone),
      status: data.status,
      notes: data.notes || null,
    },
    { onConflict: "employee_id,date" },
  );

  if (error) return { error: error.message };

  revalidatePath("/attendance/team");
  return { success: true };
}

export async function deleteAttendanceEntry(id: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("attendance")
    .delete()
    .eq("id", id)
    .eq("company_id", check.companyId);

  if (error) return { error: error.message };

  revalidatePath("/attendance/team");
  return { success: true };
}
