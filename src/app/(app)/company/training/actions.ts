"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { trainingCourseSchema } from "@/lib/validations/training";

export type ActionResult = { error: string } | { success: true };

function toCourseFields(data: {
  name: string;
  instructor?: string;
  provider?: string;
  duration?: string;
  cost?: number | string;
  start_date?: string;
  end_date?: string;
  description?: string;
}) {
  return {
    name: data.name,
    instructor: data.instructor || null,
    provider: data.provider || null,
    duration: data.duration || null,
    cost: data.cost === "" || data.cost === undefined ? null : Number(data.cost),
    start_date: data.start_date || null,
    end_date: data.end_date || null,
    description: data.description || null,
  };
}

export async function createTrainingCourse(input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = trainingCourseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase.from("training_courses").insert({
    company_id: check.companyId,
    ...toCourseFields(parsed.data),
  });
  if (error) return { error: error.message };

  revalidatePath("/company/training");
  return { success: true };
}

export async function updateTrainingCourse(courseId: string, input: unknown): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = trainingCourseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("training_courses")
    .update(toCourseFields(parsed.data))
    .eq("id", courseId)
    .eq("company_id", check.companyId);
  if (error) return { error: error.message };

  revalidatePath("/company/training");
  revalidatePath("/training");
  return { success: true };
}

export async function setCourseActive(courseId: string, isActive: boolean): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("training_courses")
    .update({ is_active: isActive })
    .eq("id", courseId)
    .eq("company_id", check.companyId);
  if (error) return { error: error.message };

  revalidatePath("/company/training");
  revalidatePath("/training");
  return { success: true };
}

export async function archiveOrDeleteCourse(courseId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error: deleteError } = await supabase
    .from("training_courses")
    .delete()
    .eq("id", courseId)
    .eq("company_id", check.companyId);
  if (!deleteError) {
    revalidatePath("/company/training");
    return { success: true };
  }

  if (deleteError.code === "23503") {
    const { error: deactivateError } = await supabase
      .from("training_courses")
      .update({ is_active: false })
      .eq("id", courseId);
    if (deactivateError) return { error: deactivateError.message };
    revalidatePath("/company/training");
    revalidatePath("/training");
    return { success: true };
  }

  return { error: deleteError.message };
}

export async function enrollEmployeeInCourse(courseId: string, employeeId: string): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { error } = await supabase.from("employee_training").insert({
    employee_id: employeeId,
    course_id: courseId,
  });
  if (error) {
    if (error.code === "23505") return { error: "This employee is already enrolled in this course." };
    return { error: error.message };
  }

  revalidatePath("/company/training");
  return { success: true };
}

export async function getTrainingCertificateUrlAdmin(
  trainingId: string,
): Promise<{ error: string } | { url: string }> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const supabase = await createClient();
  const { data: record } = await supabase
    .from("employee_training")
    .select("certificate_file_path")
    .eq("id", trainingId)
    .maybeSingle();
  if (!record?.certificate_file_path) return { error: "No certificate on this enrollment." };

  const { data: signed, error } = await supabase.storage
    .from("training-certificates")
    .createSignedUrl(record.certificate_file_path, 60);
  if (error || !signed) return { error: error?.message ?? "Could not create link." };

  return { url: signed.signedUrl };
}
