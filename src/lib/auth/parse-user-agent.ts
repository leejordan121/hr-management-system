// Small, dependency-free user-agent parser for login-history display
// purposes only -- not a fingerprinting tool, just enough to show
// "Chrome on Windows" style rows in a security-history table.

export type ParsedUserAgent = {
  browser: string;
  os: string;
  deviceType: "desktop" | "mobile" | "tablet" | "unknown";
};

export function parseUserAgent(ua: string | null): ParsedUserAgent {
  if (!ua) return { browser: "Unknown", os: "Unknown", deviceType: "unknown" };

  let browser = "Unknown";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/chrome\//i.test(ua)) browser = "Chrome";
  else if (/firefox\//i.test(ua)) browser = "Firefox";
  else if (/safari\//i.test(ua) && !/chrome|chromium|android/i.test(ua)) browser = "Safari";

  let os = "Unknown";
  if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let deviceType: ParsedUserAgent["deviceType"] = "desktop";
  if (/ipad|tablet/i.test(ua)) deviceType = "tablet";
  else if (/mobi|iphone|android/i.test(ua)) deviceType = "mobile";

  return { browser, os, deviceType };
}
