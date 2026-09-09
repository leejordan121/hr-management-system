"use server";

import { createClient } from "@/lib/supabase/server";
import { getLoginContext } from "@/lib/auth/login-context";
import { loginSchema, mfaCodeSchema } from "@/lib/validations/auth";

const MAX_LOGIN_ATTEMPTS = 5;

export type LoginResult =
  | { status: "error"; message: string; attemptsRemaining?: number }
  | { status: "locked_out"; lockedUntil: string }
  | { status: "mfa_required" }
  | { status: "success" };

export async function signIn(input: unknown): Promise<LoginResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { email, password } = parsed.data;

  const supabase = await createClient();
  const ctx = await getLoginContext();

  const { data: lockoutRows } = await supabase.rpc("get_login_lockout_state", { p_email: email });
  const lockout = lockoutRows?.[0];
  if (lockout?.locked) {
    await supabase.rpc("record_login_attempt", {
      p_email: email,
      p_success: false,
      p_failure_reason: "locked_out",
      p_ip: ctx.ip,
      p_user_agent: ctx.userAgent,
      p_browser: ctx.browser,
      p_os: ctx.os,
      p_device_type: ctx.deviceType,
    });
    return { status: "locked_out", lockedUntil: lockout.locked_until };
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    const reason = signInError.code === "email_not_confirmed" ? "email_not_confirmed" : "invalid_credentials";
    await supabase.rpc("record_login_attempt", {
      p_email: email,
      p_success: false,
      p_failure_reason: reason,
      p_ip: ctx.ip,
      p_user_agent: ctx.userAgent,
      p_browser: ctx.browser,
      p_os: ctx.os,
      p_device_type: ctx.deviceType,
    });
    if (reason === "email_not_confirmed") {
      return { status: "error", message: "Please confirm your email before signing in." };
    }

    const { data: postAttempt } = await supabase.rpc("get_login_lockout_state", { p_email: email });
    const recentFailures = postAttempt?.[0]?.recent_failures;
    const attemptsRemaining =
      typeof recentFailures === "number" ? Math.max(MAX_LOGIN_ATTEMPTS - recentFailures, 0) : undefined;

    return { status: "error", message: "Invalid email or password.", attemptsRemaining };
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== aal.nextLevel) {
    // Password was correct, but MFA is still pending -- don't record a
    // success row yet; verifyLoginMfa below records the real outcome.
    return { status: "mfa_required" };
  }

  await supabase.rpc("record_login_attempt", {
    p_email: email,
    p_success: true,
    p_failure_reason: null,
    p_ip: ctx.ip,
    p_user_agent: ctx.userAgent,
    p_browser: ctx.browser,
    p_os: ctx.os,
    p_device_type: ctx.deviceType,
  });
  return { status: "success" };
}

export async function verifyLoginMfa(input: unknown): Promise<LoginResult> {
  const parsed = mfaCodeSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid code." };
  }

  const supabase = await createClient();
  const ctx = await getLoginContext();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email ?? "";

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factorId = factors?.totp?.[0]?.id;
  if (!factorId) {
    return { status: "error", message: "No 2FA method found on this account." };
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code: parsed.data.code,
  });

  if (error) {
    await supabase.rpc("record_login_attempt", {
      p_email: email,
      p_success: false,
      p_failure_reason: "mfa_failed",
      p_ip: ctx.ip,
      p_user_agent: ctx.userAgent,
      p_browser: ctx.browser,
      p_os: ctx.os,
      p_device_type: ctx.deviceType,
    });
    return { status: "error", message: "Invalid code. Please try again." };
  }

  await supabase.rpc("record_login_attempt", {
    p_email: email,
    p_success: true,
    p_failure_reason: null,
    p_ip: ctx.ip,
    p_user_agent: ctx.userAgent,
    p_browser: ctx.browser,
    p_os: ctx.os,
    p_device_type: ctx.deviceType,
  });
  return { status: "success" };
}
