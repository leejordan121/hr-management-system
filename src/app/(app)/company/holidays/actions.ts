"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { holidaySchema } from "@/lib/validations/holiday";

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
      error: "You don't have permission to manage holidays.",
    };
  }
  if (profile.role !== "super_admin" && !profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true };
}

export async function createHoliday(
  companyId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  let duplicateQuery = supabase
    .from("holidays")
    .select("id")
    .eq("company_id", companyId)
    .eq("date", data.date);
  duplicateQuery = data.branch_id
    ? duplicateQuery.eq("branch_id", data.branch_id)
    : duplicateQuery.is("branch_id", null);
  duplicateQuery = data.department_id
    ? duplicateQuery.eq("department_id", data.department_id)
    : duplicateQuery.is("department_id", null);
  const { data: duplicate } = await duplicateQuery.maybeSingle();
  if (duplicate) return { error: "A holiday already exists for this date and scope." };

  const { error } = await supabase.from("holidays").insert({
    company_id: companyId,
    name: data.name,
    date: data.date,
    holiday_type: data.holiday_type,
    is_recurring: data.is_recurring,
    branch_id: data.branch_id || null,
    department_id: data.department_id || null,
    description: data.description || null,
  });

  if (error) return { error: error.message };

  revalidatePath("/company/holidays");
  revalidatePath("/");
  return { success: true };
}

export async function updateHoliday(
  holidayId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("holidays")
    .update({
      name: data.name,
      date: data.date,
      holiday_type: data.holiday_type,
      is_recurring: data.is_recurring,
      branch_id: data.branch_id || null,
      department_id: data.department_id || null,
      description: data.description || null,
    })
    .eq("id", holidayId);

  if (error) return { error: error.message };

  revalidatePath("/company/holidays");
  revalidatePath("/");
  return { success: true };
}

export async function deleteHoliday(holidayId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("holidays").delete().eq("id", holidayId);

  if (error) return { error: error.message };

  revalidatePath("/company/holidays");
  revalidatePath("/");
  return { success: true };
}
