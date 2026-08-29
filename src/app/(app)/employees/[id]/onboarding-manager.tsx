"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ONBOARDING_CHECKLIST_ITEMS,
  onboardingProgress,
  type OnboardingChecklist,
} from "@/lib/types/onboarding";

import { completeOnboarding, setOnboardingChecklistItem } from "./onboarding-actions";

export type OnboardingRow = {
  id: string;
  status: "in_progress" | "completed";
  checklist: OnboardingChecklist;
  completed_at: string | null;
};

export function OnboardingManager({ onboarding }: { onboarding: OnboardingRow | null }) {
  const t = useTranslations("modules.employeeDirectory.onboarding");

  if (!onboarding) {
    return (
      <div className="rounded-lg border bg-card p-6">
        <EmptyState
          icon={UserPlus}
          title={t("noOnboardingTitle")}
          description={t("noOnboardingDescription")}
        />
      </div>
    );
  }

  return <ChecklistCard onboarding={onboarding} />;
}

function ChecklistCard({ onboarding }: { onboarding: OnboardingRow }) {
  const t = useTranslations("modules.employeeDirectory.onboarding");
  const tChecklist = useTranslations("modules.employeeDirectory.onboarding.checklist");
  const tStatus = useTranslations("statusLabels.onboardingCaseStatus");
  const [checklist, setChecklist] = useState<OnboardingChecklist>(onboarding.checklist);
  const [isPending, startTransition] = useTransition();
  const { done, total } = onboardingProgress(checklist);
  const allChecked = done === total;
  const isCompleted = onboarding.status === "completed";

  function toggle(key: keyof OnboardingChecklist) {
    const nextValue = !checklist[key];
    setChecklist((prev) => ({ ...prev, [key]: nextValue }));
    startTransition(async () => {
      const result = await setOnboardingChecklistItem(onboarding.id, key, nextValue);
      if ("error" in result) {
        toast.error(result.error);
        setChecklist((prev) => ({ ...prev, [key]: !nextValue }));
      }
    });
  }

  function handleComplete() {
    startTransition(async () => {
      const result = await completeOnboarding(onboarding.id);
      if ("error" in result) toast.error(result.error);
      else toast.success(t("onboardingCompleted"));
    });
  }

  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">
            {t("doneOfTotal", { done, total })}
          </p>
        </div>
        <Badge variant={isCompleted ? "success" : "warning"}>
          {tStatus(onboarding.status)}
        </Badge>
      </div>

      <div className="space-y-2">
        {ONBOARDING_CHECKLIST_ITEMS.map((item) => (
          <label key={item.key} className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={checklist[item.key]}
              onCheckedChange={() => toggle(item.key)}
              disabled={isPending || isCompleted}
            />
            {tChecklist(item.key)}
          </label>
        ))}
      </div>

      {!isCompleted && (
        <div className="flex justify-end">
          <Button disabled={!allChecked || isPending} onClick={handleComplete}>
            {t("markComplete")}
          </Button>
        </div>
      )}
    </div>
  );
}
