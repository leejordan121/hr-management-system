"use server";

import { createClient } from "@/lib/supabase/server";

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function resendConfirmation(email: string): Promise<{ error?: string }> {
  if (!email) return { error: "Missing email." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${siteUrl()}/auth/confirm?next=/` },
  });
  if (error) return { error: error.message };
  return {};
}
