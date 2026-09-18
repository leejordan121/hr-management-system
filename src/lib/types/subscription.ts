export type SubscriptionPlan = "starter" | "business" | "professional" | "enterprise";
export type SubscriptionStatus = "trialing" | "active" | "paused";

export const PLAN_LABELS: Record<SubscriptionPlan, string> = {
  starter: "Starter",
  business: "Business",
  professional: "Professional",
  enterprise: "Enterprise",
};

// Matches /pricing exactly -- the included-headcount limit each plan's
// price covers. null = unlimited (Enterprise never "crosses"). Mirrored
// server-side in migration 0075's check_plan_limit_crossing() trigger,
// which is the actual source of truth for when a crossing gets logged --
// this copy is for display only (e.g. showing "20" next to "Starter" in
// the UI), so if pricing ever changes, update both places.
export const PLAN_EMPLOYEE_LIMITS: Record<SubscriptionPlan, number | null> = {
  starter: 20,
  business: 100,
  professional: 500,
  enterprise: null,
};

export type CompanySubscription = {
  company_id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  trial_ends_at: string | null;
  created_at: string;
};

export type PlanLimitCrossing = {
  company_id: string;
  plan: SubscriptionPlan;
  employee_count: number;
  employee_limit: number;
  crossed_at: string;
};
