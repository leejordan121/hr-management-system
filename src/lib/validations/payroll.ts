import { z } from "zod";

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
  basic_salary: z.coerce.number().positive("Enter a basic salary greater than 0"),
  items: z.array(salaryStructureItemInputSchema),
});

export type SalaryStructureInput = z.infer<typeof salaryStructureSchema>;

export const payRunPeriodSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export type PayRunPeriodInput = z.infer<typeof payRunPeriodSchema>;
