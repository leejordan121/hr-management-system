import { z } from "zod";

export const branchSchema = z.object({
  name: z.string().trim().min(1, "Branch name is required").max(200),
  code: z.union([z.literal(""), z.string().trim().max(50)]).optional(),
  is_active: z.boolean(),
});

export type BranchInput = z.infer<typeof branchSchema>;
