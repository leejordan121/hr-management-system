import { refresh } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import type { ApprovalDecisionType, ApprovalSubjectType } from "@/lib/types/approval";

export async function decideApproval(
  subjectType: ApprovalSubjectType,
  subjectId: string,
  decision: ApprovalDecisionType,
  notes: string | null,
): Promise<{ error: string } | { success: true }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_approval", {
    p_subject_type: subjectType,
    p_subject_id: subjectId,
    p_decision: decision,
    p_notes: notes,
  });

  if (error) return { error: error.message };
  refresh();
  return { success: true };
}
