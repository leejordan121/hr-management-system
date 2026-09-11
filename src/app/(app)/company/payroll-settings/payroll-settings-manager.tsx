"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolvePayPeriodBounds } from "@/lib/payroll/calculate";

import { updatePayrollCutoffDay } from "./actions";

const CALENDAR_MONTH = "calendar_month";
const CUSTOM_CUTOFF = "custom_cutoff";

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function PayrollSettingsManager({ initialCutoffDay }: { initialCutoffDay: number | null }) {
  const t = useTranslations("modules.company.payrollSettings");
  const tc = useTranslations("common");
  const [mode, setMode] = useState(initialCutoffDay == null ? CALENDAR_MONTH : CUSTOM_CUTOFF);
  const [cutoffDay, setCutoffDay] = useState(initialCutoffDay ?? 7);
  const [isPending, startTransition] = useTransition();

  const preview = useMemo(() => {
    const today = new Date();
    const effectiveDay = mode === CALENDAR_MONTH ? null : cutoffDay;
    return resolvePayPeriodBounds(today.getFullYear(), today.getMonth() + 1, effectiveDay);
  }, [mode, cutoffDay]);

  function handleSave() {
    startTransition(async () => {
      const result = await updatePayrollCutoffDay({
        cutoff_day: mode === CALENDAR_MONTH ? null : cutoffDay,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("settingsSaved"));
    });
  }

  return (
    <div className="max-w-lg space-y-6">
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="text-sm font-medium">{t("title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("description")}</p>

        <div className="mt-5 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="payroll-cutoff-mode">{t("payPeriodLabel")}</Label>
            <Select
              items={{ [CALENDAR_MONTH]: t("calendarMonthOption"), [CUSTOM_CUTOFF]: t("customCutoffOption") }}
              value={mode}
              onValueChange={(value) => value && setMode(value)}
            >
              <SelectTrigger id="payroll-cutoff-mode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={CALENDAR_MONTH}>{t("calendarMonthOption")}</SelectItem>
                <SelectItem value={CUSTOM_CUTOFF}>{t("customCutoffOption")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {mode === CUSTOM_CUTOFF && (
            <div className="space-y-2">
              <Label htmlFor="payroll-cutoff-day">{t("cutoffDayLabel")}</Label>
              <Input
                id="payroll-cutoff-day"
                type="number"
                min={1}
                max={31}
                value={cutoffDay}
                onChange={(e) => setCutoffDay(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
                className="w-24"
              />
              <p className="text-xs text-muted-foreground">{t("cutoffDayHint")}</p>
            </div>
          )}

          <div className="rounded-lg border border-dashed bg-muted/40 p-3 text-sm">
            <p className="font-medium">{t("previewLabel")}</p>
            <p className="mt-1 text-muted-foreground">
              {formatDate(preview.start)} &ndash; {formatDate(preview.end)}
            </p>
          </div>

          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? tc("saving") : tc("saveChanges")}
          </Button>
        </div>
      </div>
    </div>
  );
}
