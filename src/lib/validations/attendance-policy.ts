import { z } from "zod";

// A blank string means "not set" (stored as null) -- these fields are only
// meaningful once the matching *_enabled toggle is on, enforced below by
// superRefine rather than making them unconditionally required.
const optionalNonNegativeInt = z
  .union([z.literal(""), z.coerce.number().int().min(0)])
  .optional();
const optionalNonNegativeAmount = z
  .union([z.literal(""), z.coerce.number().min(0).max(99_999_999.99, "Amount can't exceed 99,999,999.99")])
  .optional();

export const attendancePolicySchema = z
  .object({
    // "" (company-wide default) or a specific shift's id.
    shift_id: z.union([z.literal(""), z.uuid()]),
    late_deduction_enabled: z.boolean(),
    late_deduction_type: z.enum(["fixed", "per_minute", "percentage_of_daily", "salary_proportional"]).optional(),
    late_deduction_amount: optionalNonNegativeAmount,
    max_daily_deduction: optionalNonNegativeAmount,
    max_monthly_deduction: optionalNonNegativeAmount,
    half_day_enabled: z.boolean(),
    half_day_threshold_minutes: optionalNonNegativeInt,
    absent_threshold_minutes: optionalNonNegativeInt,
    early_checkout_enabled: z.boolean(),
    early_checkout_grace_minutes: optionalNonNegativeInt,
    early_checkout_deduction_enabled: z.boolean(),
    overtime_enabled: z.boolean(),
    overtime_min_minutes: optionalNonNegativeInt,
    overtime_rate_multiplier: z
      .union([z.literal(""), z.coerce.number().min(1).max(10)])
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.late_deduction_enabled) {
      if (!data.late_deduction_type) {
        ctx.addIssue({ code: "custom", message: "Choose a deduction type.", path: ["late_deduction_type"] });
      }
      if (data.late_deduction_amount === "" || data.late_deduction_amount === undefined) {
        ctx.addIssue({ code: "custom", message: "Enter a deduction amount.", path: ["late_deduction_amount"] });
      }
    }
    if (data.half_day_enabled && (data.half_day_threshold_minutes === "" || data.half_day_threshold_minutes === undefined)) {
      ctx.addIssue({ code: "custom", message: "Enter the half-day threshold.", path: ["half_day_threshold_minutes"] });
    }
  });

export type AttendancePolicyInput = z.infer<typeof attendancePolicySchema>;
