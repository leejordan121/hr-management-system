"use client";

import { Coffee, LogIn, LogOut, Play } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { AttendanceRecord } from "@/lib/types/attendance";
import { computeWorkedMinutes, formatMinutes } from "@/lib/types/attendance";

import { checkIn, checkOut, endBreak, startBreak } from "./actions";

function formatTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function AttendanceTracker({
  today,
}: {
  today: AttendanceRecord | null;
}) {
  const [remote, setRemote] = useState(false);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ error: string } | { success: true }>) {
    startTransition(async () => {
      const result = await action();
      if ("error" in result) {
        toast.error(result.error);
      } else {
        toast.success("Updated");
      }
    });
  }

  const onBreak = !!today?.break_start && !today.break_end;
  const workedMinutes = today ? computeWorkedMinutes(today) : null;

  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </p>
          <div className="mt-1 flex items-center gap-4 text-sm">
            <span>
              Check-in:{" "}
              <span className="font-medium">{formatTime(today?.check_in ?? null)}</span>
            </span>
            <span>
              Check-out:{" "}
              <span className="font-medium">
                {formatTime(today?.check_out ?? null)}
              </span>
            </span>
            {workedMinutes !== null && (
              <span>
                Worked:{" "}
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
                Working remotely today
              </label>
              <Button disabled={isPending} onClick={() => run(() => checkIn(remote))}>
                <LogIn />
                Check in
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
                  End break
                </Button>
              ) : (
                <Button
                  variant="outline"
                  disabled={isPending}
                  onClick={() => run(startBreak)}
                >
                  <Play />
                  Start break
                </Button>
              )}
              <Button
                disabled={isPending || onBreak}
                onClick={() => run(checkOut)}
              >
                <LogOut />
                Check out
              </Button>
            </>
          )}

          {today?.check_out && (
            <p className="text-sm text-muted-foreground">
              You&apos;re checked out for today.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
