"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { employeeRequestSchema } from "@/lib/validations/employee-request";

export type ActionResult = { error: string } | { success: true };

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function saveEmployeeRequest(
  requestId: string | null,
  input: unknown,
  submit: boolean,
): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = employeeRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const fields = {
    request_type: data.request_type,
    title: data.title,
    description: data.description || null,
    status: submit ? ("submitted" as const) : ("draft" as const),
  };

  if (requestId) {
    const { data: existing } = await supabase
      .from("employee_requests")
      .select("id, status")
      .eq("id", requestId)
      .eq("employee_id", profile.id)
      .maybeSingle();

    if (!existing) return { error: "Request not found." };
    if (existing.status !== "draft") {
      return { error: "Only a draft request can be edited — withdraw it first." };
    }

    const { error } = await supabase.from("employee_requests").update(fields).eq("id", requestId);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("employee_requests").insert({
      ...fields,
      company_id: profile.company_id,
      employee_id: profile.id,
    });
    if (error) return { error: error.message };
  }

  revalidatePath("/requests");
  revalidatePath("/requests/review");
  revalidatePath("/approvals");
  revalidatePath("/");
  return { success: true };
}

export async function submitEmployeeRequest(requestId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Request not found." };
  if (existing.status !== "draft") {
    return { error: "Only a draft request can be submitted." };
  }

  const { error } = await supabase
    .from("employee_requests")
    .update({ status: "submitted" })
    .eq("id", requestId);

  if (error) return { error: error.message };

  revalidatePath("/requests");
  revalidatePath("/requests/review");
  revalidatePath("/approvals");
  revalidatePath("/");
  return { success: true };
}

export async function withdrawEmployeeRequest(requestId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Request not found." };
  if (existing.status !== "submitted") {
    return { error: "Only a submitted request can be withdrawn." };
  }

  const { error } = await supabase
    .from("employee_requests")
    .update({ status: "draft" })
    .eq("id", requestId);

  if (error) return { error: error.message };

  revalidatePath("/requests");
  revalidatePath("/requests/review");
  revalidatePath("/approvals");
  revalidatePath("/");
  return { success: true };
}

export async function deleteEmployeeRequest(requestId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Request not found." };
  if (existing.status !== "draft") {
    return { error: "Only a draft request can be deleted." };
  }

  const { error } = await supabase.from("employee_requests").delete().eq("id", requestId);
  if (error) return { error: error.message };

  revalidatePath("/requests");
  revalidatePath("/");
  return { success: true };
}
