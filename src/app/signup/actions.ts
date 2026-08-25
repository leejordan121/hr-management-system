"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/slugify";
import { signupSchema } from "@/lib/validations/auth";

export type SignupResult = { error: string } | { success: true };

// Public self-serve signup: creates a brand-new company plus its first
// company_admin, then signs that user straight in. Every write here needs
// the service-role client -- an anonymous actor has no RLS grant to insert
// into companies or profiles (see admin_hr_can_insert_profiles /
// super_admin_full_access_companies) -- mirroring how inviteEmployee
// (src/app/(app)/employees/actions.ts) creates an auth user then fills in
// their profile as a second step, since handle_new_user only ever creates
// a bare, company-less 'employee' row.
export async function signUpCompany(input: unknown): Promise<SignupResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { companyName, fullName, email, password } = parsed.data;

  const adminClient = createAdminClient();
  if (!adminClient) return { error: "Signup is not configured. Please contact support." };

  const baseSlug = slugify(companyName) || "company";
  let slug = baseSlug;
  for (let suffix = 2; suffix < 50; suffix++) {
    const { data: existing } = await adminClient.from("companies").select("id").eq("slug", slug).maybeSingle();
    if (!existing) break;
    slug = `${baseSlug}-${suffix}`;
  }

  const { data: created, error: createUserError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (createUserError) return { error: createUserError.message };
  const userId = created.user.id;

  const { data: company, error: companyError } = await adminClient
    .from("companies")
    .insert({ name: companyName, slug, created_by: userId })
    .select("id")
    .single();
  if (companyError) {
    await adminClient.auth.admin.deleteUser(userId);
    return { error: companyError.message };
  }

  const { error: profileError } = await adminClient
    .from("profiles")
    .update({ company_id: company.id, role: "company_admin", full_name: fullName })
    .eq("id", userId);
  if (profileError) {
    await adminClient.auth.admin.deleteUser(userId);
    await adminClient.from("companies").delete().eq("id", company.id);
    return { error: profileError.message };
  }

  // Sign in via the cookie-bound server client so the browser leaves this
  // action with a real session, same end state as /login.
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) return { error: signInError.message };

  return { success: true };
}
