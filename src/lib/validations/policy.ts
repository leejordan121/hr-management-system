import { z } from "zod";

// Parses the raw FormData a policy create/update action receives -- booleans
// arrive as the literal strings "true"/"false" (see policies-manager.tsx's
// formData.set), so z.coerce.boolean() would be wrong here: it coerces the
// non-empty string "false" to `true`.
export const policySchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  category: z.union([z.literal(""), z.string().trim().max(100)]).optional(),
  body: z.union([z.literal(""), z.string().trim().max(20000)]).optional(),
  is_mandatory: z.union([z.literal("true"), z.literal("false")]).transform((v) => v === "true"),
});

export type PolicyInput = z.infer<typeof policySchema>;

// The client-side form works with a real boolean for its Checkbox field --
// policies-manager.tsx converts it to "true"/"false" itself when building
// the FormData passed to the server action above.
export const policyFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  category: z.union([z.literal(""), z.string().trim().max(100)]).optional(),
  body: z.union([z.literal(""), z.string().trim().max(20000)]).optional(),
  is_mandatory: z.boolean(),
});

export type PolicyFormValues = z.infer<typeof policyFormSchema>;
