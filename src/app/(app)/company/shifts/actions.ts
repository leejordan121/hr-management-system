"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { shiftSchema } from "@/lib/validations/shift";

export type ActionResult = { error: string } | { success: true };

type PermissionCheck = { ok: true } | { ok: false; error: string };

async function requireCompanyAdminOrHr(): Promise<PermissionCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "super_admin"
  ) {
    return {
      ok: false,
      error: "You don't have permission to manage shifts.",
    };
  }
  if (profile.role !== "super_admin" && !profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true };
}

export async function createShift(
  companyId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = shiftSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("shifts").insert({
    company_id: companyId,
    name: data.name,
    start_time: data.start_time,
    end_time: data.end_time,
    break_start: data.break_start || null,
    break_end: data.break_end || null,
    working_days: data.working_days,
    grace_minutes: data.grace_minutes,
    is_active: data.is_active,
  });

  if (error) {
    if (error.code === "23505") return { error: "A shift with that name already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/shifts");
  return { success: true };
}

export async function updateShift(
  shiftId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = shiftSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("shifts")
    .update({
      name: data.name,
      start_time: data.start_time,
      end_time: data.end_time,
      break_start: data.break_start || null,
      break_end: data.break_end || null,
      working_days: data.working_days,
      grace_minutes: data.grace_minutes,
      is_active: data.is_active,
    })
    .eq("id", shiftId);

  if (error) {
    if (error.code === "23505") return { error: "A shift with that name already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/shifts");
  return { success: true };
}

export async function deleteShift(shiftId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("shifts").delete().eq("id", shiftId);

  if (error) return { error: error.message };

  revalidatePath("/company/shifts");
  revalidatePath("/company/departments");
  revalidatePath("/employees");
  return { success: true };
}
