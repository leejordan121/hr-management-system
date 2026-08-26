"use server";

import { revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { completeTrainingSchema } from "@/lib/validations/training";

export type ActionResult = { error: string } | { success: true };

const MAX_CERTIFICATE_SIZE = 10 * 1024 * 1024;

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function enrollInCourse(courseId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("employee_training").insert({
    employee_id: check.profile.id,
    course_id: courseId,
  });
  if (error) {
    if (error.code === "23505") return { error: "You're already enrolled in this course." };
    return { error: error.message };
  }

  revalidatePath("/training");
  return { success: true };
}

export async function markTrainingComplete(
  trainingId: string,
  formData: FormData,
): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const raw = Object.fromEntries(formData.entries());
  const parsed = completeTrainingSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const data = parsed.data;

  const file = formData.get("certificate");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile && file.size > MAX_CERTIFICATE_SIZE) return { error: "Certificate file must be under 10MB." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_training")
    .select("id, certificate_file_path, training_courses(start_date)")
    .eq("id", trainingId)
    .eq("employee_id", profile.id)
    .maybeSingle();
  if (!existing) return { error: "Enrollment not found." };

  const courseStartDate = (existing.training_courses as unknown as { start_date: string | null } | null)
    ?.start_date;
  if (courseStartDate && data.completion_date < courseStartDate) {
    return { error: "Completion date can't be before the course's start date." };
  }

  let filePath = existing.certificate_file_path;
  if (hasFile && file instanceof File) {
    const ext = file.name.split(".").pop() ?? "pdf";
    filePath = `${profile.company_id}/${profile.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("training-certificates").upload(filePath, file);
    if (uploadError) return { error: uploadError.message };
  }

  const { error } = await supabase
    .from("employee_training")
    .update({
      status: "completed",
      completion_date: data.completion_date,
      notes: data.notes || null,
      certificate_file_path: filePath,
    })
    .eq("id", trainingId);
  if (error) return { error: error.message };

  if (hasFile && existing.certificate_file_path && existing.certificate_file_path !== filePath) {
    await supabase.storage.from("training-certificates").remove([existing.certificate_file_path]);
  }

  revalidatePath("/training");
  revalidatePath("/company/training");
  return { success: true };
}

export async function dropTraining(trainingId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("employee_training")
    .update({ status: "dropped" })
    .eq("id", trainingId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { success: true };
}

export async function resumeTraining(trainingId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("employee_training")
    .update({ status: "enrolled", completion_date: null })
    .eq("id", trainingId)
    .eq("employee_id", check.profile.id);
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { success: true };
}

export async function withdrawEnrollment(trainingId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("employee_training")
    .select("certificate_file_path")
    .eq("id", trainingId)
    .eq("employee_id", check.profile.id)
    .maybeSingle();
  if (!existing) return { error: "Enrollment not found." };

  const { error } = await supabase.from("employee_training").delete().eq("id", trainingId);
  if (error) return { error: error.message };

  if (existing.certificate_file_path) {
    await supabase.storage.from("training-certificates").remove([existing.certificate_file_path]);
  }

  revalidatePath("/training");
  return { success: true };
}

export async function getTrainingCertificateUrl(
  trainingId: string,
): Promise<{ error: string } | { url: string }> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: record } = await supabase
    .from("employee_training")
    .select("certificate_file_path")
    .eq("id", trainingId)
    .eq("employee_id", check.profile.id)
    .maybeSingle();
  if (!record?.certificate_file_path) return { error: "No certificate on this enrollment." };

  const { data: signed, error } = await supabase.storage
    .from("training-certificates")
    .createSignedUrl(record.certificate_file_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
