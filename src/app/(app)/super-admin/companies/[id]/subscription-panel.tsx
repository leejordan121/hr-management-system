"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { extendTrial, setSubscriptionStatus } from "../actions";

export type CompanySubscriptionRow = {
  company_id: string;
  plan: string;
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

export function SubscriptionPanel({ subscription }: { subscription: CompanySubscriptionRow | null }) {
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
      const newEnd = new Date(Date.now() + 10 * 86_400_000).toISOString();
      const result = await extendTrial(subscription!.company_id, newEnd);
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
          <span className="text-muted-foreground">{t("planLabel", { plan: subscription.plan })}</span>
          {subscription.status === "trialing" && (
            <span className="text-muted-foreground">
              {t("trialEndsLabel", { date: formatDate(subscription.trial_ends_at) })}
            </span>
          )}
        </div>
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
