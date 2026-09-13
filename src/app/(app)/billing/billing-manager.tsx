"use client";

import { CreditCard, Download, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { GateState } from "@/lib/subscription/types";
import { trialDaysRemaining } from "@/lib/subscription/types";

const PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  business: "Business",
  professional: "Professional",
  enterprise: "Enterprise",
};

export function BillingManager({ gate }: { gate: GateState }) {
  const t = useTranslations("modules.billing");
  const [exporting, setExporting] = useState(false);

  const daysLeft = trialDaysRemaining(gate.trialEndsAt);
  const planLabel = gate.plan ? (PLAN_LABELS[gate.plan] ?? gate.plan) : null;

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch("/billing/export");
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `company-data-export-${new Date().toISOString().slice(0, 10)}.ndjson`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("planTitle")}</CardTitle>
          <CardDescription>{t("planDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            {gate.status === "active" ? (
              <Badge variant="success">{t("statusActive")}</Badge>
            ) : gate.status === "paused" ? (
              <Badge variant="destructive">{t("statusPaused")}</Badge>
            ) : (
              <Badge variant="warning">{t("statusTrialing")}</Badge>
            )}
            {planLabel && <span className="text-sm text-muted-foreground">{planLabel}</span>}
          </div>

          {gate.status === "trialing" && !gate.blocked && daysLeft !== null && (
            <Alert>
              <ShieldCheck />
              <AlertTitle>{t("trialActiveTitle", { count: daysLeft })}</AlertTitle>
              <AlertDescription>{t("trialActiveDescription")}</AlertDescription>
            </Alert>
          )}

          {gate.blocked && (
            <Alert variant="destructive">
              <ShieldAlert />
              <AlertTitle>{t("blockedTitle")}</AlertTitle>
              <AlertDescription>{t("blockedDescription")}</AlertDescription>
            </Alert>
          )}

          <Button disabled className="gap-2">
            <CreditCard />
            {t("payWithPaypal")}
          </Button>
          {/* The button is unconditionally disabled -- PayPal isn't wired
              up in any state yet, not just once paused -- so this note
              should always show alongside it, not only when blocked. */}
          <p className="text-xs text-muted-foreground">{t("payComingSoon")}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("exportTitle")}</CardTitle>
          <CardDescription>{t("exportDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" onClick={handleExport} disabled={exporting} className="gap-2">
            <Download />
            {exporting ? t("exporting") : t("exportButton")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("exportFilesNotice")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
