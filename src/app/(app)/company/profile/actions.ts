"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { companyProfileSchema } from "@/lib/validations/company";

export type ActionResult = { error: string } | { success: true };

function canEditCompany(
  profile: NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>>,
  companyId: string,
) {
  if (profile.role === "super_admin") return true;
  return profile.role === "company_admin" && profile.company_id === companyId;
}

export async function updateCompanyProfile(
  companyId: string,
  input: unknown,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };
  if (!canEditCompany(profile, companyId)) {
    return { error: "You don't have permission to edit this company." };
  }

  const parsed = companyProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("companies")
    .update({
      name: data.name,
      legal_name: data.legal_name || null,
      registration_number: data.registration_number || null,
      tax_number: data.tax_number || null,
      industry: data.industry || null,
      company_type: data.company_type || null,
      website: data.website || null,
      email: data.email || null,
      phone: data.phone || null,
      address_line1: data.address_line1 || null,
      city: data.city || null,
      state_province: data.state_province || null,
      postal_code: data.postal_code || null,
      country: data.country || null,
      timezone: data.timezone,
      currency: data.currency,
      date_format: data.date_format,
      fiscal_year_start_month: data.fiscal_year_start_month,
      description: data.description || null,
    })
    .eq("id", companyId);

  if (error) return { error: error.message };

  revalidatePath("/company/profile");
  revalidatePath(`/super-admin/companies/${companyId}`);
  return { success: true };
}

export async function uploadCompanyLogo(
  companyId: string,
  formData: FormData,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };
  if (!canEditCompany(profile, companyId)) {
    return { error: "You don't have permission to edit this company." };
  }

  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "No file provided." };
  }
  if (!file.type.startsWith("image/")) {
    return { error: "Logo must be an image file." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { error: "Logo must be under 2MB." };
  }

  const supabase = await createClient();
  const ext = file.name.split(".").pop() ?? "png";
  const path = `${companyId}/logo-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("company-logos")
    .upload(path, file, { upsert: true });

  if (uploadError) return { error: uploadError.message };

  const {
    data: { publicUrl },
  } = supabase.storage.from("company-logos").getPublicUrl(path);

  const { error: updateError } = await supabase
    .from("companies")
    .update({ logo_url: publicUrl })
    .eq("id", companyId);

  if (updateError) return { error: updateError.message };

  revalidatePath("/company/profile");
  revalidatePath(`/super-admin/companies/${companyId}`);
  return { success: true };
}
