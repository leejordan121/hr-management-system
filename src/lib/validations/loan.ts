import { z } from "zod";

export const loanSchema = z.object({
  employee_id: z.uuid("Select an employee"),
  loan_type: z.enum(["loan", "advance"]),
  principal_amount: z.coerce.number().positive("Enter an amount greater than 0"),
  installment_count: z.coerce.number().int().min(1, "At least 1 installment").max(60, "Too many installments"),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  reason: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type LoanInput = z.infer<typeof loanSchema>;
