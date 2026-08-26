"use client";

import { ArrowRight, ShieldCheck } from "lucide-react";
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
  APPROVAL_CHAIN_PRESET_LABELS,
  APPROVAL_STEP_TYPE_LABELS,
  APPROVAL_SUBJECT_TYPE_LABELS,
  CONFIGURABLE_SUBJECT_TYPES,
  stepsToPreset,
  type ApprovalChainPreset,
  type ApprovalSubjectType,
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

const PRESET_ITEMS: Record<ApprovalChainPreset, string> = {
  manager_only: APPROVAL_CHAIN_PRESET_LABELS.manager_only,
  admin_hr_only: APPROVAL_CHAIN_PRESET_LABELS.admin_hr_only,
  manager_then_admin_hr: APPROVAL_CHAIN_PRESET_LABELS.manager_then_admin_hr,
  admin_hr_then_manager: APPROVAL_CHAIN_PRESET_LABELS.admin_hr_then_manager,
};

export function ApprovalChainsManager({ chains }: { chains: ChainWithSteps[] }) {
  const [isPending, startTransition] = useTransition();
  const chainsByType = new Map(chains.map((c) => [c.subject_type, c]));

  function handlePresetChange(subjectType: ApprovalSubjectType, preset: ApprovalChainPreset) {
    startTransition(async () => {
      const result = await updateApprovalChainPreset(subjectType, { preset });
      if ("error" in result) toast.error(result.error);
      else toast.success("Approval chain updated");
    });
  }

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-muted-foreground">
        Choose who must sign off before each type of request is finalized. Offboarding and Time
        Entries are always reviewed by Admin/HR only.
      </p>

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
                <h3 className="font-medium">{APPROVAL_SUBJECT_TYPE_LABELS[subjectType]}</h3>
                <div className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  {steps.map((step, index) => (
                    <span key={index} className="flex items-center gap-1.5">
                      {index > 0 && <ArrowRight className="size-3.5" />}
                      {APPROVAL_STEP_TYPE_LABELS[step]}
                    </span>
                  ))}
                </div>
              </div>
              {configurable ? (
                <Select
                  items={PRESET_ITEMS}
                  value={currentPreset ?? undefined}
                  onValueChange={(v) => handlePresetChange(subjectType, v as ApprovalChainPreset)}
                  disabled={isPending}
                >
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(APPROVAL_CHAIN_PRESET_LABELS).map(([preset, label]) => (
                      <SelectItem key={preset} value={preset}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <ShieldCheck className="size-4" />
                  Fixed
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
