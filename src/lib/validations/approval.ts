import { z } from "zod";

export const approvalChainPresetSchema = z.object({
  preset: z.enum(["manager_only", "admin_hr_only", "manager_then_admin_hr", "admin_hr_then_manager"]),
});

export type ApprovalChainPresetInput = z.infer<typeof approvalChainPresetSchema>;

export const approvalDecisionSchema = z.object({
  subject_type: z.enum(["leave_request", "expense", "offboarding", "time_entry", "profile_change", "employee_request", "benefit_claim", "shift_change"]),
  subject_id: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type ApprovalDecisionInput = z.infer<typeof approvalDecisionSchema>;
