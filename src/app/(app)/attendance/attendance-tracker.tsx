"use client";

import { Coffee, LogIn, LogOut, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { AttendanceRecord } from "@/lib/types/attendance";
import { computeWorkedMinutes, formatMinutes } from "@/lib/types/attendance";

import { checkIn, checkOut, endBreak, startBreak } from "./actions";

// Renders in the COMPANY's timezone, not the viewer's own browser/OS
// timezone -- lateness is judged against company time, so a remote
// employee in a different timezone than HQ must see the same check-in
// time HR would see for the exact same instant, not their own local
// wall clock.
function formatTime(iso: string | null, timezone: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone: timezone });
}

export function AttendanceTracker({
  today,
  companyTimezone,
}: {
  today: AttendanceRecord | null;
  companyTimezone: string;
}) {
  const [remote, setRemote] = useState(false);
  const [isPending, startTransition] = useTransition();
  const t = useTranslations("modules.attendance");

  function run(action: () => Promise<{ error: string } | { success: true }>) {
    startTransition(async () => {
      const result = await action();
      if ("error" in result) {
        toast.error(result.error);
      } else {
        toast.success(t("updated"));
      }
    });
  }

  const onBreak = !!today?.break_start && !today.break_end;
  const workedMinutes = today ? computeWorkedMinutes(today) : null;

  // `window` is undefined during the server render, so the server (Vercel
  // runs in UTC) never gets a say in what "today" is here -- the client
  // fills it in from the visitor's own clock on hydration instead. Without
  // this, whichever calendar day the server happened to be in at render
  // time can stick as a stale header whenever that differs from the
  // visitor's local day (e.g. near midnight UTC) -- same class of bug
  // already fixed once in the dashboard greeting; see
  // https://react.dev/reference/react-dom/client/hydrateRoot#handling-different-client-and-server-content
  const todayLabel =
    typeof window === "undefined"
      ? ""
      : new Date().toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        });

  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground" suppressHydrationWarning>
            {todayLabel}
          </p>
          <div className="mt-1 flex items-center gap-4 text-sm">
            <span>
              {t("checkIn")}:{" "}
              <span className="font-medium">{formatTime(today?.check_in ?? null, companyTimezone)}</span>
            </span>
            <span>
              {t("checkOut")}:{" "}
              <span className="font-medium">
                {formatTime(today?.check_out ?? null, companyTimezone)}
              </span>
            </span>
            {workedMinutes !== null && (
              <span>
                {t("worked")}:{" "}
                <span className="font-medium">
                  {formatMinutes(workedMinutes)}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!today && (
            <>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Checkbox
                  checked={remote}
                  onCheckedChange={(v) => setRemote(v === true)}
                />
                {t("workingRemotelyToday")}
              </label>
              <Button disabled={isPending} onClick={() => run(() => checkIn(remote))}>
                <LogIn />
                {t("checkInAction")}
              </Button>
            </>
          )}

          {today && !today.check_out && (
            <>
              {onBreak ? (
                <Button
                  variant="outline"
                  disabled={isPending}
                  onClick={() => run(endBreak)}
                >
                  <Coffee />
                  {t("endBreak")}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  disabled={isPending}
                  onClick={() => run(startBreak)}
                >
                  <Play />
                  {t("startBreak")}
                </Button>
              )}
              <Button
                disabled={isPending || onBreak}
                onClick={() => run(checkOut)}
              >
                <LogOut />
                {t("checkOutAction")}
              </Button>
            </>
          )}

          {today?.check_out && (
            <p className="text-sm text-muted-foreground">
              {t("checkedOutForToday")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
