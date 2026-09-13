import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import type { GateState } from "./types";

const UNBLOCKED: GateState = { role: null, blocked: false, status: null, trialEndsAt: null, plan: null };

// Single source of truth for "is this session's company paused/trial-expired",
// read from the get_gate_state() RPC (supabase/migrations/0067) so every
// caller -- the proxy, requireCompanyAdminOrHr, the app layout, /billing --
// agrees on the same answer. security definer on the DB side means this
// works correctly for every role without needing a client-visible RLS
// policy that would have to be readable by manager/employee too.
//
// Server-only (imports next/headers transitively via createClient) -- the
// GateState type and trialDaysRemaining() live in ./types instead so a
// Client Component can use those without pulling this in.
//
// Wrapped in cache() since it's called from multiple places per request
// (layout + requireCompanyAdminOrHr in the same render/action).
export const getGateState = cache(async function getGateState(): Promise<GateState> {
  const supabase = await createClient();
  const { data: rows } = await supabase.rpc("get_gate_state");
  const data = rows?.[0];
  if (!data) return UNBLOCKED;

  return {
    role: data.role,
    blocked: data.blocked,
    status: data.status,
    trialEndsAt: data.trial_ends_at,
    plan: data.plan,
  };
});
