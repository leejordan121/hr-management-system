"use client";

import { ArrowRight, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CONFIGURABLE_SUBJECT_TYPES,
  stepsToPreset,
  type ApprovalChainPreset,
  type ApprovalSubjectType,
  type ApprovalStepType,
} from "@/lib/types/approval";

import type { ChainWithSteps } from "./page";
import { updateApprovalChainPreset } from "./actions";

const SUBJECT_TYPE_ORDER: ApprovalSubjectType[] = [
  "leave_request",
  "expense",
  "offboarding",
  "time_entry",
  "profile_change",
  "employee_request",
  "benefit_claim",
];

const PRESET_VALUES: ApprovalChainPreset[] = [
  "manager_only",
  "admin_hr_only",
  "manager_then_admin_hr",
  "admin_hr_then_manager",
];

export function ApprovalChainsManager({ chains }: { chains: ChainWithSteps[] }) {
  const t = useTranslations("modules.company.approvalChains");
  const tSubjectType = useTranslations("statusLabels.approvalSubjectType");
  const tPreset = useTranslations("statusLabels.approvalChainPreset");
  const tStepType = useTranslations("statusLabels.approvalStepType");
  const [isPending, startTransition] = useTransition();
  const chainsByType = new Map(chains.map((c) => [c.subject_type, c]));
  const presetItems = Object.fromEntries(PRESET_VALUES.map((preset) => [preset, tPreset(preset)]));

  function handlePresetChange(subjectType: ApprovalSubjectType, preset: ApprovalChainPreset) {
    startTransition(async () => {
      const result = await updateApprovalChainPreset(subjectType, { preset });
      if ("error" in result) toast.error(result.error);
      else toast.success(t("chainUpdated"));
    });
  }

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-muted-foreground">{t("intro")}</p>

      <div className="space-y-3">
        {SUBJECT_TYPE_ORDER.map((subjectType) => {
          const chain = chainsByType.get(subjectType);
          const steps = chain?.steps.map((s) => s.approver_type) ?? [];
          const configurable = CONFIGURABLE_SUBJECT_TYPES.includes(subjectType);
          const currentPreset = stepsToPreset(steps);

          return (
            <div
              key={subjectType}
              className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h3 className="font-medium">{tSubjectType(subjectType)}</h3>
                <div className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  {steps.map((step: ApprovalStepType, index) => (
                    <span key={index} className="flex items-center gap-1.5">
                      {index > 0 && <ArrowRight className="size-3.5" />}
                      {tStepType(step)}
                    </span>
                  ))}
                </div>
              </div>
              {configurable ? (
                <Select
                  items={presetItems}
                  value={currentPreset ?? undefined}
                  onValueChange={(v) => handlePresetChange(subjectType, v as ApprovalChainPreset)}
                  disabled={isPending}
                >
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESET_VALUES.map((preset) => (
                      <SelectItem key={preset} value={preset}>
                        {tPreset(preset)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <ShieldCheck className="size-4" />
                  {t("fixed")}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
