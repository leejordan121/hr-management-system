"use client";

import { useTranslations } from "next-intl";

type GreetingKey = "goodMorning" | "goodAfternoon" | "goodEvening";

function greetingKeyForHour(hour: number): GreetingKey {
  if (hour < 12) return "goodMorning";
  if (hour < 18) return "goodAfternoon";
  return "goodEvening";
}

export function DashboardGreeting({
  name,
  subtitle,
}: {
  name: string;
  subtitle: string;
}) {
  const t = useTranslations("dashboard");
  // `window` is undefined during the server render, so the server has no
  // opinion on time of day here; the client fills it in from the visitor's
  // own clock on hydration (Vercel's server runs in UTC, which rarely
  // matches the visitor's local time of day). suppressHydrationWarning is
  // React's documented way to opt out of the resulting mismatch warning --
  // https://react.dev/reference/react-dom/client/hydrateRoot#handling-different-client-and-server-content
  const greetingKey =
    typeof window === "undefined" ? null : greetingKeyForHour(new Date().getHours());

  return (
    <div>
      <h1 className="text-2xl font-semibold" suppressHydrationWarning>
        {greetingKey ? `${t(greetingKey)}, ` : ""}
        {name.split(" ")[0]}
      </h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}
