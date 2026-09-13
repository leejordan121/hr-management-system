import { cache } from "react";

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
//
// Wrapped in React's cache() because this is called dozens of times per
// request across nested Server Components and Server Actions -- without
// it, every single call re-hits GoTrue's auth.getUser() (a network round
// trip) plus a Postgres query. cache() scopes the memoized result to one
// request, so it's safe even though a mutation could in principle change
// the profile mid-request (every mutation in this app re-renders via a
// fresh request/revalidation rather than reusing the same render pass).
export const getCurrentProfile = cache(async function getCurrentProfile(): Promise<Profile | null> {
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
});
