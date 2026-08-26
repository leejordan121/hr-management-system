import { z } from "zod";

export const skillSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  category: z.enum(["technical", "soft", "language", "other"]),
});

export type SkillInput = z.infer<typeof skillSchema>;

export const employeeSkillSchema = z.object({
  skill_id: z.uuid("Choose a skill"),
  proficiency_level: z.enum(["beginner", "intermediate", "advanced", "expert"]),
  notes: z.union([z.literal(""), z.string().trim().max(500)]).optional(),
});

export type EmployeeSkillInput = z.infer<typeof employeeSkillSchema>;

export const certificationSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  issuing_organization: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  credential_id: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  issue_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  expiry_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")]).optional(),
  notes: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
}).superRefine((data, ctx) => {
  if (data.issue_date && data.expiry_date && data.expiry_date < data.issue_date) {
    ctx.addIssue({
      code: "custom",
      path: ["expiry_date"],
      message: "Expiry date can't be before the issue date.",
    });
  }
});

export type CertificationInput = z.infer<typeof certificationSchema>;
