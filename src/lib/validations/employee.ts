import { z } from "zod";

const optionalText = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max)]).optional();

const optionalUuid = z.union([z.literal(""), z.uuid()]).optional();

const optionalDate = z.union([
  z.literal(""),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
]).optional();

export const EMPLOYMENT_TYPE_VALUES = [
  "full_time",
  "part_time",
  "contract",
  "temporary",
  "intern",
  "freelancer",
  "consultant",
] as const;

export const EMPLOYEE_STATUS_VALUES = [
  "active",
  "probation",
  "on_leave",
  "suspended",
  "resigned",
  "terminated",
  "retired",
  "archived",
] as const;

export const ASSIGNABLE_ROLE_VALUES = [
  "company_admin",
  "hr",
  "manager",
  "employee",
] as const;

export const employeeProfileSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(200),
  job_title: optionalText(150),
  employee_number: optionalText(50),
  phone: optionalText(50),
  gender: optionalText(50),
  date_of_birth: optionalDate,
  nationality: optionalText(100),
  address_line1: optionalText(255),
  city: optionalText(100),
  country: optionalText(100),
  emergency_contact_name: optionalText(200),
  emergency_contact_phone: optionalText(50),
  branch_id: optionalUuid,
  department_id: optionalUuid,
  manager_id: optionalUuid,
  shift_id: optionalUuid,
  employment_type: z
    .union([z.literal(""), z.enum(EMPLOYMENT_TYPE_VALUES)])
    .optional(),
  employee_status: z.enum(EMPLOYEE_STATUS_VALUES),
  joining_date: optionalDate,
  confirmation_date: optionalDate,
  probation_end_date: optionalDate,
  contract_start_date: optionalDate,
  contract_end_date: optionalDate,
  work_location: optionalText(150),
  role: z.enum(ASSIGNABLE_ROLE_VALUES),
}).superRefine((data, ctx) => {
  if (data.joining_date && data.probation_end_date && data.probation_end_date < data.joining_date) {
    ctx.addIssue({
      code: "custom",
      path: ["probation_end_date"],
      message: "Probation end date can't be before the joining date.",
    });
  }
  if (
    data.contract_start_date &&
    data.contract_end_date &&
    data.contract_end_date < data.contract_start_date
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["contract_end_date"],
      message: "Contract end date can't be before the contract start date.",
    });
  }
});

export type EmployeeProfileInput = z.infer<typeof employeeProfileSchema>;

export const inviteEmployeeSchema = z.object({
  email: z.email("Enter a valid email"),
  full_name: z.string().trim().min(1, "Name is required").max(200),
  role: z.enum(ASSIGNABLE_ROLE_VALUES),
  job_title: optionalText(150),
  branch_id: optionalUuid,
  department_id: optionalUuid,
  manager_id: optionalUuid,
  employment_type: z
    .union([z.literal(""), z.enum(EMPLOYMENT_TYPE_VALUES)])
    .optional(),
  joining_date: optionalDate,
});

export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>;
