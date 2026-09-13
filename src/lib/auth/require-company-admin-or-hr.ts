import { getGateState } from "@/lib/subscription/get-gate-state";
import { getCurrentProfile } from "@/lib/supabase/get-profile";

export type PermissionCheck =
  | { ok: true; companyId: string }
  | { ok: false; error: string };

export async function requireCompanyAdminOrHr(): Promise<PermissionCheck> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not signed in." };
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    return {
      ok: false,
      error: "You don't have permission to do that.",
    };
  }
  if (!profile.company_id) {
    return { ok: false, error: "No company assigned." };
  }

  // The DB guard trigger backstops this for direct-to-database writes, but
  // a couple of admin/hr actions (inviteEmployee, resendInvite) run on the
  // service-role client, which the guard trigger deliberately lets through
  // -- this is the layer that actually stops those once a company is
  // paused, with a clean message instead of a raw exception.
  const gate = await getGateState();
  if (gate.blocked) {
    return {
      ok: false,
      error: "Your company's subscription needs attention. Go to Billing to restore access.",
    };
  }

  return { ok: true, companyId: profile.company_id };
}
