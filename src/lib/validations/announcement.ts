import { z } from "zod";

const optionalUuid = z.union([z.literal(""), z.uuid()]).optional();

export const announcementSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  body: z.string().trim().min(1, "Body is required").max(5000),
  is_pinned: z.boolean(),
  branch_id: optionalUuid,
  department_id: optionalUuid,
  expires_at: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
});

export type AnnouncementInput = z.infer<typeof announcementSchema>;
