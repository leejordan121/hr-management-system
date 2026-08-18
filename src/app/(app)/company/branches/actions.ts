"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { branchSchema } from "@/lib/validations/branch";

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
      error: "You don't have permission to manage branches.",
    };
  }
  if (profile.role !== "super_admin" && !profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true };
}

export async function createBranch(
  companyId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = branchSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("branches").insert({
    company_id: companyId,
    name: parsed.data.name,
    code: parsed.data.code || null,
    is_active: parsed.data.is_active,
  });

  if (error) {
    if (error.code === "23505") return { error: "That code is already used." };
    return { error: error.message };
  }

  revalidatePath("/company/branches");
  return { success: true };
}

export async function updateBranch(
  branchId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = branchSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("branches")
    .update({
      name: parsed.data.name,
      code: parsed.data.code || null,
      is_active: parsed.data.is_active,
    })
    .eq("id", branchId);

  if (error) {
    if (error.code === "23505") return { error: "That code is already used." };
    return { error: error.message };
  }

  revalidatePath("/company/branches");
  return { success: true };
}

export async function deleteBranch(branchId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("branches").delete().eq("id", branchId);

  if (error) return { error: error.message };

  revalidatePath("/company/branches");
  return { success: true };
}
