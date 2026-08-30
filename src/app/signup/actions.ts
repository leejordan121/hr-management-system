"use server";

import { generateEmployeeNumber } from "@/lib/employees/employee-number";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/slugify";
import { signupSchema } from "@/lib/validations/auth";

export type SignupResult = { error: string } | { success: true };

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

// Public self-serve signup: creates a brand-new company plus its first
// company_admin. The auth user itself is created via the plain (anon)
// client's signUp() rather than admin.createUser(), specifically because
// admin.createUser() never sends any email at all -- it's a pure
// admin-provisioning call -- while signUp() triggers Supabase's real
// confirmation email as part of the same call (Module 41). The
// service-role client is still needed for what only it can do: an
// anonymous actor has no RLS grant to insert into companies or profiles
// (see admin_hr_can_insert_profiles / super_admin_full_access_companies) --
// mirroring how inviteEmployee (src/app/(app)/employees/actions.ts)
// creates an auth user then fills in their profile as a second step, since
// handle_new_user only ever creates a bare, company-less 'employee' row.
//
// The account is unconfirmed at this point, so there is no session to sign
// into yet -- the caller redirects to /signup/check-email instead of the
// app.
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

  const supabase = await createClient();
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${siteUrl()}/auth/confirm?next=/`,
    },
  });
  if (signUpError) return { error: signUpError.message };
  const userId = signUpData.user?.id;
  if (!userId) return { error: "Could not create your account. Please try again." };

  // signUp() ran on a separate connection (the cookie-bound anon client)
  // from adminClient's service-role connection below. handle_new_user()
  // creates the bare profiles row in the SAME transaction as the
  // auth.users insert, so polling for that row here is a reliable "has the
  // new user actually committed yet" fence -- without it, the very next
  // insert into companies (referencing this same userId as created_by) can
  // occasionally run before that transaction is visible to adminClient,
  // failing with a foreign key violation on a brand-new signup.
  for (let attempt = 0; attempt < 10; attempt++) {
    const { data: newProfile } = await adminClient
      .from("profiles")
      .select("id")
      .eq("id", userId)
      .maybeSingle();
    if (newProfile) break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  const { data: company, error: companyError } = await adminClient
    .from("companies")
    .insert({ name: companyName, slug, created_by: userId })
    .select("id")
    .single();
  if (companyError) {
    await adminClient.auth.admin.deleteUser(userId);
    return { error: companyError.message };
  }

  // Same auto-assigned employee ID treatment as an invited employee (Module
  // 41's own build) -- the owner has no branch/department yet at this
  // point, so this always lands on the generic EMP0001-style fallback.
  const baseUpdate = { company_id: company.id, role: "company_admin" as const, full_name: fullName };

  for (let attempt = 0; attempt < 5; attempt++) {
    const employeeNumber = await generateEmployeeNumber(adminClient, company.id, null, null, attempt);

    const { error: profileError } = await adminClient
      .from("profiles")
      .update({ ...baseUpdate, employee_number: employeeNumber })
      .eq("id", userId);

    if (!profileError) break;

    const isUniqueViolation = profileError.code === "23505";
    if (!isUniqueViolation || attempt === 4) {
      await adminClient.auth.admin.deleteUser(userId);
      await adminClient.from("companies").delete().eq("id", company.id);
      return { error: profileError.message };
    }
  }

  return { success: true };
}
