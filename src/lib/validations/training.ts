import { z } from "zod";

import { optionalMoneyAmountSchema } from "./money";

export const trainingCourseSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  instructor: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  provider: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  duration: z.union([z.literal(""), z.string().trim().max(100)]).optional(),
  cost: optionalMoneyAmountSchema(10),
  start_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  end_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  description: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
}).superRefine((data, ctx) => {
  if (data.start_date && data.end_date && data.end_date < data.start_date) {
    ctx.addIssue({
      code: "custom",
      path: ["end_date"],
      message: "End date can't be before the start date.",
    });
  }
});

export type TrainingCourseInput = z.infer<typeof trainingCourseSchema>;

export const completeTrainingSchema = z.object({
  completion_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
});

export type CompleteTrainingInput = z.infer<typeof completeTrainingSchema>;
