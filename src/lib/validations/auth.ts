import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Applied everywhere a NEW password is set (signup, password reset). Login
// deliberately keeps the looser loginSchema above, since it must still
// accept passwords chosen before this policy existed.
export const passwordPolicySchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .regex(/[A-Za-z]/, "Password must contain at least one letter")
  .regex(/[0-9]/, "Password must contain at least one number");

export const SIGNUP_PLAN_VALUES = ["starter", "business", "professional", "enterprise"] as const;

export const signupSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required").max(200),
  fullName: z.string().trim().min(1, "Your name is required").max(200),
  email: z.email("Enter a valid email"),
  password: passwordPolicySchema,
  plan: z.enum(SIGNUP_PLAN_VALUES).default("starter"),
});

export type SignupInput = z.infer<typeof signupSchema>;

export const forgotPasswordSchema = z.object({
  email: z.email("Enter a valid email"),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  password: passwordPolicySchema,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const mfaCodeSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export type MfaCodeInput = z.infer<typeof mfaCodeSchema>;
