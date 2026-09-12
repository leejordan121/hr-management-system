"use server";

import { refresh, revalidatePath } from "next/cache";

import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import { myProfileSchema } from "@/lib/validations/my-profile";

export type ActionResult = { error: string } | { success: true; pendingApproval?: boolean };

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

async function requireSelf() {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false as const, error: "Not signed in." };
  if (!profile.company_id) return { ok: false as const, error: "No company assigned." };
  return { ok: true as const, profile };
}

export async function updateMyProfile(input: unknown): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const parsed = myProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  const { data: current } = await supabase
    .from("profiles")
    .select("date_of_birth")
    .eq("id", profile.id)
    .single();

  const newDateOfBirth = data.date_of_birth || null;
  const currentDateOfBirth = current?.date_of_birth ?? null;
  // The first time date_of_birth is set (currently null), there's nothing to
  // game yet, so it saves immediately like every other field. Any change
  // after that has to go through profile_change_requests instead --
  // guard_profile_updates rejects a direct write here regardless, but this
  // check gives a cleaner error than letting that trigger reject it.
  const needsApproval = currentDateOfBirth !== null && newDateOfBirth !== currentDateOfBirth;

  if (needsApproval) {
    if (!newDateOfBirth) {
      return {
        error: "Date of birth can't be cleared once set — contact HR if this needs to change.",
      };
    }

    const { data: existingRequest } = await supabase
      .from("profile_change_requests")
      .select("id")
      .eq("employee_id", profile.id)
      .eq("field_name", "date_of_birth")
      .eq("status", "pending")
      .maybeSingle();

    if (existingRequest) {
      return { error: "You already have a date of birth change awaiting HR approval." };
    }

    const { error: requestError } = await supabase.from("profile_change_requests").insert({
      company_id: profile.company_id,
      employee_id: profile.id,
      field_name: "date_of_birth",
      old_value: currentDateOfBirth,
      new_value: newDateOfBirth,
    });
    if (requestError) return { error: requestError.message };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      phone: data.phone || null,
      gender: data.gender || null,
      ...(needsApproval ? {} : { date_of_birth: newDateOfBirth }),
      nationality: data.nationality || null,
      address_line1: data.address_line1 || null,
      city: data.city || null,
      country: data.country || null,
      emergency_contact_name: data.emergency_contact_name || null,
      emergency_contact_phone: data.emergency_contact_phone || null,
    })
    .eq("id", profile.id);

  if (error) return { error: error.message };

  revalidatePath("/profile");
  revalidatePath("/approvals");
  revalidatePath("/");
  refresh();
  return { success: true, pendingApproval: needsApproval };
}

export async function withdrawProfileChangeRequest(requestId: string): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("profile_change_requests")
    .select("id, status")
    .eq("id", requestId)
    .eq("employee_id", profile.id)
    .maybeSingle();

  if (!existing) return { error: "Change request not found." };
  if (existing.status !== "pending") {
    return { error: "Only a pending request can be withdrawn." };
  }

  const { error } = await supabase.from("profile_change_requests").delete().eq("id", requestId);
  if (error) return { error: error.message };

  revalidatePath("/profile");
  revalidatePath("/approvals");
  refresh();
  return { success: true };
}

export async function uploadMyAvatar(formData: FormData): Promise<ActionResult> {
  const check = await requireSelf();
  if (!check.ok) return { error: check.error };
  const { profile } = check;

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "No file selected." };
  }
  if (file.size > MAX_AVATAR_SIZE) {
    return { error: "Photo must be under 2MB." };
  }

  const supabase = await createClient();
  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${profile.id}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, file, { upsert: true });
  if (uploadError) return { error: uploadError.message };

  const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(path);

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrlData.publicUrl })
    .eq("id", profile.id);

  if (updateError) return { error: updateError.message };

  revalidatePath("/profile");
  revalidatePath("/");
  refresh();
  return { success: true };
}
