import { z } from "zod";

import { moneyAmountSchema } from "./money";

export const expenseCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(100),
  is_active: z.boolean(),
});

export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>;

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date");

export const expenseSchema = z.object({
  category_id: z.uuid("Choose a category"),
  amount: moneyAmountSchema(10, "Enter an amount greater than 0"),
  expense_date: dateString.refine(
    (value) => value <= new Date().toISOString().slice(0, 10),
    "Expense date can't be in the future",
  ),
  description: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;

export const expenseReviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type ExpenseReviewInput = z.infer<typeof expenseReviewSchema>;
