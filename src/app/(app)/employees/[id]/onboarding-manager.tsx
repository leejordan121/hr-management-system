"use client";

import { UserPlus } from "lucide-react";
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
  if (!onboarding) {
    return (
      <div className="rounded-lg border bg-card p-6">
        <EmptyState
          icon={UserPlus}
          title="No onboarding case"
          description="This employee joined before onboarding tracking was introduced, or their case was never created."
        />
      </div>
    );
  }

  return <ChecklistCard onboarding={onboarding} />;
}

function ChecklistCard({ onboarding }: { onboarding: OnboardingRow }) {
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
      else toast.success("Onboarding marked complete");
    });
  }

  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">
            {done} of {total} complete
          </p>
        </div>
        <Badge variant={isCompleted ? "success" : "warning"}>
          {isCompleted ? "Completed" : "In progress"}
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
            {item.label}
          </label>
        ))}
      </div>

      {!isCompleted && (
        <div className="flex justify-end">
          <Button disabled={!allChecked || isPending} onClick={handleComplete}>
            Mark onboarding complete
          </Button>
        </div>
      )}
    </div>
  );
}
