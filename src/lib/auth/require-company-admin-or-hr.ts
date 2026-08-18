import { getCurrentProfile } from "@/lib/supabase/get-profile";

export type PermissionCheck =
  | { ok: true; companyId: string }
  | { ok: false; error: string };

export async function requireCompanyAdminOrHr(): Promise<PermissionCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    return {
      ok: false,
      error: "You don't have permission to do that.",
    };
  }
  if (!profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true, companyId: profile.company_id };
}
