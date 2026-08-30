"use server";

import { revalidatePath } from "next/cache";

import { generateEmployeeNumber } from "@/lib/employees/employee-number";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import {
  employeeProfileSchema,
  inviteEmployeeSchema,
} from "@/lib/validations/employee";

export type ActionResult = { error: string } | { success: true };

type PermissionCheck =
  | { ok: true; companyId: string }
  | { ok: false; error: string };

async function requireCompanyAdminOrHr(): Promise<PermissionCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    return {
      ok: false,
      error: "You don't have permission to manage employees.",
    };
  }
  if (!profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }
  return { ok: true, companyId: profile.company_id };
}

export async function updateEmployee(
  employeeId: string,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = employeeProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  if (data.manager_id === employeeId) {
    return { error: "An employee can't be their own manager." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: data.full_name,
      job_title: data.job_title || null,
      employee_number: data.employee_number || null,
      phone: data.phone || null,
      gender: data.gender || null,
      date_of_birth: data.date_of_birth || null,
      nationality: data.nationality || null,
      address_line1: data.address_line1 || null,
      city: data.city || null,
      country: data.country || null,
      emergency_contact_name: data.emergency_contact_name || null,
      emergency_contact_phone: data.emergency_contact_phone || null,
      branch_id: data.branch_id || null,
      department_id: data.department_id || null,
      manager_id: data.manager_id || null,
      shift_id: data.shift_id || null,
      employment_type: data.employment_type || null,
      employee_status: data.employee_status,
      joining_date: data.joining_date || null,
      confirmation_date: data.confirmation_date || null,
      probation_end_date: data.probation_end_date || null,
      contract_start_date: data.contract_start_date || null,
      contract_end_date: data.contract_end_date || null,
      work_location: data.work_location || null,
      role: data.role,
    })
    .eq("id", employeeId)
    .eq("company_id", check.companyId);

  if (error) {
    if (error.code === "23505") {
      return { error: "That employee number is already used." };
    }
    return { error: error.message };
  }

  revalidatePath("/employees");
  revalidatePath(`/employees/${employeeId}`);
  return { success: true };
}

export async function inviteEmployee(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const adminClient = createAdminClient();
  if (!adminClient) {
    return {
      error:
        "Inviting new employees isn't configured yet (missing service role key).",
    };
  }

  const parsed = inviteEmployeeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data: invited, error: inviteError } =
    await adminClient.auth.admin.inviteUserByEmail(data.email, {
      data: { full_name: data.full_name },
      redirectTo: `${siteUrl}/auth/confirm?next=/accept-invite`,
    });

  if (inviteError) {
    return { error: inviteError.message };
  }

  // The handle_new_user trigger already created a bare profiles row for
  // this new auth user — fill in the company assignment on top of it.
  const baseUpdate = {
    company_id: check.companyId,
    role: data.role,
    full_name: data.full_name,
    job_title: data.job_title || null,
    branch_id: data.branch_id || null,
    department_id: data.department_id || null,
    manager_id: data.manager_id || null,
    employment_type: data.employment_type || null,
    joining_date: data.joining_date || null,
  };

  // Auto-assign a readable employee ID (e.g. a "New York" branch + "Online"
  // department -> NYO0001) so HR doesn't have to fill one in manually for
  // every invite. Still just a starting point -- HR/company admin can
  // change it later from the employee's profile. A handful of retries
  // covers the (rare) case of two invites landing at the same instant and
  // computing the same next number -- the unique (company_id,
  // employee_number) constraint is what actually catches that.
  for (let attempt = 0; attempt < 5; attempt++) {
    const employeeNumber = await generateEmployeeNumber(
      adminClient,
      check.companyId,
      data.branch_id || null,
      data.department_id || null,
      attempt,
    );

    const { error: updateError } = await adminClient
      .from("profiles")
      .update({ ...baseUpdate, employee_number: employeeNumber })
      .eq("id", invited.user.id);

    if (!updateError) break;

    const isUniqueViolation = updateError.code === "23505";
    if (!isUniqueViolation || attempt === 4) {
      return { error: updateError.message };
    }
  }

  revalidatePath("/employees");
  return { success: true };
}

// For when the original invite link died before the employee could use it
// (expired, already consumed by an email link-scanner, etc.) -- calls the
// same inviteUserByEmail API again, which re-sends a fresh link for an
// account that hasn't set a password yet. If the employee already
// completed setup, Supabase rejects this (the account is no longer in an
// invitable state) -- that failure is expected and means they should use
// "Forgot password" on the login page instead, not a bug in this action.
export async function resendInvite(employeeId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const adminClient = createAdminClient();
  if (!adminClient) {
    return {
      error: "Inviting new employees isn't configured yet (missing service role key).",
    };
  }

  const { data: employee, error: fetchError } = await adminClient
    .from("profiles")
    .select("email, full_name, company_id")
    .eq("id", employeeId)
    .single();
  if (fetchError || !employee || employee.company_id !== check.companyId) {
    return { error: "Employee not found." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(employee.email, {
    data: { full_name: employee.full_name },
    redirectTo: `${siteUrl}/auth/confirm?next=/accept-invite`,
  });
  if (inviteError) {
    return { error: inviteError.message };
  }

  return { success: true };
}

export async function uploadEmployeeAvatar(
  employeeId: string,
  formData: FormData,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "No file provided." };
  }
  if (!file.type.startsWith("image/")) {
    return { error: "Avatar must be an image file." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { error: "Avatar must be under 2MB." };
  }

  const supabase = await createClient();
  const ext = file.name.split(".").pop() ?? "png";
  const path = `${employeeId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, file, { upsert: true });

  if (uploadError) return { error: uploadError.message };

  const {
    data: { publicUrl },
  } = supabase.storage.from("avatars").getPublicUrl(path);

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrl })
    .eq("id", employeeId)
    .eq("company_id", check.companyId);

  if (updateError) return { error: updateError.message };

  revalidatePath("/employees");
  revalidatePath(`/employees/${employeeId}`);
  return { success: true };
}
