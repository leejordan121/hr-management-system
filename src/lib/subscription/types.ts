import type { UserRole } from "@/lib/supabase/get-profile";

export type SubscriptionStatus = "trialing" | "active" | "paused";

export type GateState = {
  role: UserRole | null;
  blocked: boolean;
  status: SubscriptionStatus | null;
  trialEndsAt: string | null;
  plan: string | null;
};

export function trialDaysRemaining(trialEndsAt: string | null): number | null {
  if (!trialEndsAt) return null;
  const ms = new Date(trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}
