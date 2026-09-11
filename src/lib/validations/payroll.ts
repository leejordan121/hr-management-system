import { z } from "zod";

import { moneyAmountSchema } from "./money";

export const salaryComponentSchema = z.object({
  name: z.string().trim().min(1, "Component name is required").max(100),
  component_type: z.enum(["earning", "deduction"]),
  calculation_type: z.enum(["fixed", "percent_of_basic"]),
  is_active: z.boolean(),
});

export type SalaryComponentInput = z.infer<typeof salaryComponentSchema>;

export const salaryStructureItemInputSchema = z.object({
  component_id: z.uuid(),
  value: z.coerce.number().min(0, "Must be 0 or more"),
});

export const salaryStructureSchema = z.object({
  basic_salary: moneyAmountSchema(12, "Enter a basic salary greater than 0"),
  items: z.array(salaryStructureItemInputSchema),
});

export type SalaryStructureInput = z.infer<typeof salaryStructureSchema>;

export const payRunPeriodSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export type PayRunPeriodInput = z.infer<typeof payRunPeriodSchema>;

// `cutoff_day: null` means calendar-month billing (the default for every
// company) -- 1st through the last day of the month, exactly as before
// this setting existed.
export const payrollCutoffDaySchema = z.object({
  cutoff_day: z.coerce.number().int().min(1).max(31).nullable(),
});

export type PayrollCutoffDayInput = z.infer<typeof payrollCutoffDaySchema>;
