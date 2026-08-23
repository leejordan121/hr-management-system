import { z } from "zod";

export const jobPositionSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    department_id: z.union([z.literal(""), z.uuid()]).optional(),
    location: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
    employment_type: z.union([
      z.literal(""),
      z.enum(["full_time", "part_time", "contract", "temporary", "intern", "freelancer", "consultant"]),
    ]).optional(),
    salary_range_min: z.union([z.literal(""), z.coerce.number().nonnegative()]).optional(),
    salary_range_max: z.union([z.literal(""), z.coerce.number().nonnegative()]).optional(),
    description: z.union([z.literal(""), z.string().trim().max(5000)]).optional(),
    requirements: z.union([z.literal(""), z.string().trim().max(5000)]).optional(),
    skills: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
    hiring_manager_id: z.union([z.literal(""), z.uuid()]).optional(),
    is_active: z.boolean(),
  })
  .refine(
    (data) => {
      if (!data.salary_range_min || !data.salary_range_max) return true;
      return Number(data.salary_range_max) >= Number(data.salary_range_min);
    },
    { message: "Max salary must be greater than or equal to min salary", path: ["salary_range_max"] },
  );

export type JobPositionInput = z.infer<typeof jobPositionSchema>;

export const candidateSchema = z.object({
  job_position_id: z.uuid("Choose a job position"),
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.email("Invalid email"),
  phone: z.union([z.literal(""), z.string().trim().max(50)]).optional(),
  skills: z.union([z.literal(""), z.string().trim().max(1000)]).optional(),
  experience: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  education: z.union([z.literal(""), z.string().trim().max(2000)]).optional(),
  source: z.union([z.literal(""), z.string().trim().max(200)]).optional(),
  interview_notes: z.union([z.literal(""), z.string().trim().max(5000)]).optional(),
});

export type CandidateInput = z.infer<typeof candidateSchema>;

export const candidateStatusSchema = z.object({
  status: z.enum([
    "applied",
    "screening",
    "interview",
    "second_interview",
    "offer",
    "hired",
    "rejected",
    "withdrawn",
    "on_hold",
  ]),
});

export type CandidateStatusInput = z.infer<typeof candidateStatusSchema>;
