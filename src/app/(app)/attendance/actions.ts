"use server";

import { revalidatePath } from "next/cache";

import { companyToday, getCompanyTimezone } from "@/lib/company/timezone";
import { isHolidayOn } from "@/lib/holidays/resolve-holidays";
import { getEffectiveShift, isLateCheckIn } from "@/lib/shifts/effective-shift";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceStatus } from "@/lib/types/attendance";

export type ActionResult = { error: string } | { success: true };

type SelfCheck =
  | { ok: true; profile: NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>>; companyId: string }
  | { ok: false; error: string };

async function requireSelf(): Promise<SelfCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (!profile.company_id) return { ok: false, error: "No company assigned." };
  return { ok: true, profile, companyId: profile.company_id };
}

export async function checkIn(remote: boolean): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile, companyId } = check;

  const supabase = await createClient();
  const timezone = await getCompanyTimezone(supabase, companyId);
  const today = companyToday(timezone);

  const { data: existing } = await supabase
    .from("attendance")
    .select("id")
    .eq("employee_id", profile.id)
    .eq("date", today)
    .maybeSingle();

  if (existing) {
    return { error: "You've already checked in today." };
  }

  let status: AttendanceStatus = remote ? "work_from_home" : "present";
  if (!remote) {
    const [shift, { data: holidays }] = await Promise.all([
      getEffectiveShift(supabase, profile),
      supabase
        .from("holidays")
        .select("date, is_recurring, branch_id, department_id")
        .eq("company_id", profile.company_id),
    ]);
    const isTodayAHoliday = isHolidayOn(holidays ?? [], today, profile);

    if (shift && !isTodayAHoliday && isLateCheckIn(shift, timezone, new Date())) {
      status = "late";
    }
  }

  const { error } = await supabase.from("attendance").insert({
    company_id: profile.company_id,
    employee_id: profile.id,
    date: today,
    check_in: new Date().toISOString(),
    status,
  });

  if (error) return { error: error.message };

  revalidatePath("/attendance");
  revalidatePath("/");
  return { success: true };
}

export async function checkOut(): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile, companyId } = check;

  const supabase = await createClient();
  const timezone = await getCompanyTimezone(supabase, companyId);
  const { data: existing } = await supabase
    .from("attendance")
    .select("id, check_in, check_out, break_start, break_end")
    .eq("employee_id", profile.id)
    .eq("date", companyToday(timezone))
    .maybeSingle();

  if (!existing?.check_in) {
    return { error: "You haven't checked in today." };
  }
  if (existing.check_out) {
    return { error: "You've already checked out today." };
  }
  if (existing.break_start && !existing.break_end) {
    return { error: "End your break before checking out." };
  }

  const { error } = await supabase
    .from("attendance")
    .update({ check_out: new Date().toISOString() })
    .eq("id", existing.id);

  if (error) return { error: error.message };

  revalidatePath("/attendance");
  revalidatePath("/");
  return { success: true };
}

export async function startBreak(): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile, companyId } = check;

  const supabase = await createClient();
  const timezone = await getCompanyTimezone(supabase, companyId);
  const { data: existing } = await supabase
    .from("attendance")
    .select("id, check_in, check_out, break_start, break_end")
    .eq("employee_id", profile.id)
    .eq("date", companyToday(timezone))
    .maybeSingle();

  if (!existing?.check_in || existing.check_out) {
    return { error: "You can only take a break while checked in." };
  }
  if (existing.break_start && !existing.break_end) {
    return { error: "You're already on a break." };
  }

  const { error } = await supabase
    .from("attendance")
    .update({ break_start: new Date().toISOString(), break_end: null })
    .eq("id", existing.id);

  if (error) return { error: error.message };

  revalidatePath("/attendance");
  return { success: true };
}

export async function endBreak(): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile, companyId } = check;

  const supabase = await createClient();
  const timezone = await getCompanyTimezone(supabase, companyId);
  const { data: existing } = await supabase
    .from("attendance")
    .select("id, break_start, break_end")
    .eq("employee_id", profile.id)
    .eq("date", companyToday(timezone))
    .maybeSingle();

  if (!existing?.break_start || existing.break_end) {
    return { error: "You're not currently on a break." };
  }

  const { error } = await supabase
    .from("attendance")
    .update({ break_end: new Date().toISOString() })
    .eq("id", existing.id);

  if (error) return { error: error.message };

  revalidatePath("/attendance");
  return { success: true };
}
