"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { AssetStatus } from "@/lib/types/asset";
import { assetSchema, assignAssetSchema, returnAssetSchema } from "@/lib/validations/asset";

export type ActionResult = { error: string } | { success: true };

function toInsertFields(data: {
  asset_tag: string;
  name: string;
  category?: string;
  serial_number?: string;
  purchase_date?: string;
  purchase_cost?: number | string;
  notes?: string;
}) {
  return {
    asset_tag: data.asset_tag,
    name: data.name,
    category: data.category || null,
    serial_number: data.serial_number || null,
    purchase_date: data.purchase_date || null,
    purchase_cost: data.purchase_cost === "" || data.purchase_cost === undefined ? null : Number(data.purchase_cost),
    notes: data.notes || null,
  };
}

export async function createAsset(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = assetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("company_assets").insert({
    company_id: check.companyId,
    ...toInsertFields(parsed.data),
  });
  if (error) {
    if (error.code === "23505") return { error: "An asset with this tag already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/assets");
  return { success: true };
}

export async function updateAsset(assetId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = assetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("company_assets")
    .update(toInsertFields(parsed.data))
    .eq("id", assetId)
    .eq("company_id", check.companyId);
  if (error) {
    if (error.code === "23505") return { error: "An asset with this tag already exists." };
    return { error: error.message };
  }

  revalidatePath("/company/assets");
  return { success: true };
}

export async function deleteAsset(assetId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("company_assets")
    .delete()
    .eq("id", assetId)
    .eq("company_id", check.companyId);
  if (error) {
    if (error.code === "23503") {
      return { error: "This asset has assignment history — retire it instead of deleting." };
    }
    return { error: error.message };
  }

  revalidatePath("/company/assets");
  return { success: true };
}

async function requireUnassignedAsset(assetId: string, companyId: string) {
  const supabase = await createClient();
  const { data: asset } = await supabase
    .from("company_assets")
    .select("id, status")
    .eq("id", assetId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (!asset) return { ok: false as const, error: "Asset not found." };

  const { data: activeAssignment } = await supabase
    .from("asset_assignments")
    .select("id")
    .eq("asset_id", assetId)
    .is("returned_date", null)
    .maybeSingle();
  if (activeAssignment) return { ok: false as const, error: "This asset is currently assigned — return it first." };

  return { ok: true as const, supabase, asset };
}

export async function setAssetStatus(
  assetId: string,
  status: Exclude<AssetStatus, "assigned">,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const unassigned = await requireUnassignedAsset(assetId, check.companyId);
  if (!unassigned.ok) return { error: unassigned.error };

  const { error } = await unassigned.supabase.from("company_assets").update({ status }).eq("id", assetId);
  if (error) return { error: error.message };

  revalidatePath("/company/assets");
  return { success: true };
}

export async function assignAsset(assetId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = assignAssetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const unassigned = await requireUnassignedAsset(assetId, check.companyId);
  if (!unassigned.ok) return { error: unassigned.error };
  if (unassigned.asset.status === "retired") return { error: "This asset is retired and cannot be assigned." };

  const { supabase } = unassigned;
  const { data: employee } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", data.employee_id)
    .eq("company_id", check.companyId)
    .maybeSingle();
  if (!employee) return { error: "Employee not found." };

  const actingProfile = await getCurrentProfile();
  const { error: assignError } = await supabase.from("asset_assignments").insert({
    asset_id: assetId,
    employee_id: data.employee_id,
    assigned_date: data.assigned_date,
    assigned_by: actingProfile?.id ?? null,
    notes: data.notes || null,
  });
  if (assignError) {
    if (assignError.code === "23505") return { error: "This asset is already assigned — return it first." };
    return { error: assignError.message };
  }

  const { error: statusError } = await supabase
    .from("company_assets")
    .update({ status: "assigned" })
    .eq("id", assetId);
  if (statusError) return { error: statusError.message };

  revalidatePath("/company/assets");
  revalidatePath(`/employees/${data.employee_id}`);
  revalidatePath("/assets");
  return { success: true };
}

export async function returnAsset(assignmentId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = returnAssetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("asset_assignments")
    .select("id, asset_id, employee_id, returned_date, company_assets!inner(company_id)")
    .eq("id", assignmentId)
    .eq("company_assets.company_id", check.companyId)
    .maybeSingle();
  if (!assignment) return { error: "Assignment not found." };
  if (assignment.returned_date) return { error: "This assignment was already returned." };

  const { error: returnError } = await supabase
    .from("asset_assignments")
    .update({
      returned_date: new Date().toISOString().slice(0, 10),
      returned_condition: data.returned_condition || null,
    })
    .eq("id", assignmentId);
  if (returnError) return { error: returnError.message };

  const { error: statusError } = await supabase
    .from("company_assets")
    .update({ status: "available" })
    .eq("id", assignment.asset_id);
  if (statusError) return { error: statusError.message };

  revalidatePath("/company/assets");
  revalidatePath(`/employees/${assignment.employee_id}`);
  revalidatePath("/assets");
  return { success: true };
}
