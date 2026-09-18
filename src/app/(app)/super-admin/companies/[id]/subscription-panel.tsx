"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PLAN_LABELS, type PlanLimitCrossing } from "@/lib/types/subscription";

import { extendTrial, setSubscriptionStatus } from "../actions";

export type CompanySubscriptionRow = {
  company_id: string;
  plan: "starter" | "business" | "professional" | "enterprise";
  status: "trialing" | "active" | "paused";
  trial_ends_at: string | null;
};

const STATUS_VARIANT = {
  trialing: "warning",
  active: "success",
  paused: "destructive",
} as const;

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function SubscriptionPanel({
  subscription,
  planLimitCrossing,
}: {
  subscription: CompanySubscriptionRow | null;
  planLimitCrossing: PlanLimitCrossing | null;
}) {
  const t = useTranslations("modules.superAdmin.subscription");
  const tStatus = useTranslations("statusLabels.subscriptionStatus");
  const [isPending, startTransition] = useTransition();

  if (!subscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t("noRecord")}</p>
        </CardContent>
      </Card>
    );
  }

  function handleStatus(status: "trialing" | "active" | "paused") {
    startTransition(async () => {
      const result = await setSubscriptionStatus(subscription!.company_id, status);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("markedAs", { status: tStatus(status) }));
    });
  }

  function handleExtendTrial() {
    startTransition(async () => {
      const result = await extendTrial(subscription!.company_id);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("trialExtended"));
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Badge variant={STATUS_VARIANT[subscription.status]}>{tStatus(subscription.status)}</Badge>
          <span className="text-muted-foreground">{t("planLabel", { plan: PLAN_LABELS[subscription.plan] })}</span>
          {subscription.status === "trialing" && (
            <span className="text-muted-foreground">
              {t("trialEndsLabel", { date: formatDate(subscription.trial_ends_at) })}
            </span>
          )}
        </div>
        {planLimitCrossing?.plan === subscription.plan && (
          <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <p>
              {t("overLimitNotice", {
                plan: PLAN_LABELS[planLimitCrossing.plan],
                limit: planLimitCrossing.employee_limit,
                count: planLimitCrossing.employee_count,
                date: formatDate(planLimitCrossing.crossed_at),
              })}
            </p>
          </div>
        )}
        <p className="text-xs text-muted-foreground">{t("overrideNotice")}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={isPending || subscription.status === "active"}
            onClick={() => handleStatus("active")}
          >
            {t("markActive")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending || subscription.status === "paused"}
            onClick={() => handleStatus("paused")}
          >
            {t("pauseAccess")}
          </Button>
          <Button size="sm" variant="outline" disabled={isPending} onClick={handleExtendTrial}>
            {t("extendTrial")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
