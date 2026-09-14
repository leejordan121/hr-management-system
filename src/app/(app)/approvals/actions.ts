"use server";

import { revalidatePath } from "next/cache";

import { decideApproval } from "@/lib/approval/decide-approval";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { approvalDecisionSchema } from "@/lib/validations/approval";

export type ActionResult = { error: string } | { success: true };

export async function decideFromInbox(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { error: "Not signed in." };

  const parsed = approvalDecisionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const data = parsed.data;

  const result = await decideApproval(
    data.subject_type,
    data.subject_id,
    data.decision,
    data.notes || null,
  );
  if ("error" in result) return result;

  revalidatePath("/approvals");
  revalidatePath("/leave/team");
  revalidatePath("/expenses/team");
  revalidatePath("/offboarding/team");
  revalidatePath("/time-entries/review");
  revalidatePath("/attendance/team");
  revalidatePath("/shift-requests");
  revalidatePath("/");
  return { success: true };
}
