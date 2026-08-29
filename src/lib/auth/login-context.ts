import { headers } from "next/headers";

import { parseUserAgent } from "@/lib/auth/parse-user-agent";

// Shared by every server action that writes a login_history row, so the
// same request gets parsed the same way regardless of which action (login,
// MFA verify) is recording the attempt.
export async function getLoginContext() {
  const headerList = await headers();
  const userAgent = headerList.get("user-agent");
  const ip =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headerList.get("x-real-ip") ??
    null;
  const { browser, os, deviceType } = parseUserAgent(userAgent);

  return { ip, userAgent, browser, os, deviceType };
}
