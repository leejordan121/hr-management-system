"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { createCompanySchema } from "@/lib/validations/company";

export type ActionResult = { error: string } | { success: true };

export async function createCompany(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "super_admin") {
    return { error: "Only a Super Admin can create companies." };
  }

  const parsed = createCompanySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("companies").insert({
    name: parsed.data.name,
    slug: parsed.data.slug,
    created_by: profile.id,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "That slug is already taken." };
    }
    return { error: error.message };
  }

  revalidatePath("/super-admin/companies");
  return { success: true };
}

export async function setCompanyActive(
  companyId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "super_admin") {
    return { error: "Only a Super Admin can do that." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({ is_active: isActive })
    .eq("id", companyId);

  if (error) return { error: error.message };

  revalidatePath("/super-admin/companies");
  return { success: true };
}
