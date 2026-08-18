import { createClient } from "@/lib/supabase/server";

export type UserRole =
  | "super_admin"
  | "company_admin"
  | "hr"
  | "manager"
  | "employee";

export type Profile = {
  id: string;
  company_id: string | null;
  branch_id: string | null;
  department_id: string | null;
  manager_id: string | null;
  shift_id: string | null;
  role: UserRole;
  full_name: string | null;
  email: string;
  is_active: boolean;
};

// Returns null when there is no signed-in user. Reads through RLS, so a
// signed-in user only ever gets back their own row.
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, company_id, branch_id, department_id, manager_id, shift_id, role, full_name, email, is_active",
    )
    .eq("id", user.id)
    .single();

  return profile as Profile | null;
}
