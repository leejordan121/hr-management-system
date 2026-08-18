"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { leaveTypeSchema } from "@/lib/validations/leave";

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
      error: "You don't have permission to manage leave types.",
    };
  }
  if (profile.role !== "super_admin" && !profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true };
}

export async function createLeaveType(
  companyId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = leaveTypeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("leave_types").insert({
    company_id: companyId,
    name: data.name,
    is_paid: data.is_paid,
    requires_attachment: data.requires_attachment,
    default_allocation_days: data.default_allocation_days,
    is_active: data.is_active,
  });

  if (error) {
    if (error.code === "23505") return { error: "A leave type with that name already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/leave-types");
  return { success: true };
}

export async function updateLeaveType(
  leaveTypeId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = leaveTypeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("leave_types")
    .update({
      name: data.name,
      is_paid: data.is_paid,
      requires_attachment: data.requires_attachment,
      default_allocation_days: data.default_allocation_days,
      is_active: data.is_active,
    })
    .eq("id", leaveTypeId);

  if (error) {
    if (error.code === "23505") return { error: "A leave type with that name already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/leave-types");
  return { success: true };
}

export async function deleteLeaveType(leaveTypeId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("leave_types").delete().eq("id", leaveTypeId);

  if (error) {
    if (error.code === "23503") {
      return {
        error: "This leave type has requests or balances on record — deactivate it instead of deleting.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/company/leave-types");
  return { success: true };
}
