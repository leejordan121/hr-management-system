import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

// Shared landing spot for every Supabase auth email link (signup
// confirmation, password recovery). Uses the token_hash + verifyOtp
// pattern rather than the `code` exchange flow, since the exchange flow is
// cookie/device-bound and doesn't work when the link is opened from an
// email client on a different device/browser than the one that requested
// it. This requires the Supabase project's email templates to link here
// with `token_hash`/`type` query params instead of the default
// {{ .ConfirmationURL }} -- see the Module 41 plan for the exact dashboard
// change required.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/";

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      redirect(next);
    }
  }

  redirect("/auth/auth-code-error");
}
