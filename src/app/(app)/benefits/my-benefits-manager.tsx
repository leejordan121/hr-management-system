"use client";

import { HeartPulse } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BENEFIT_COVERAGE_LEVEL_LABELS,
  BENEFIT_ENROLLMENT_STATUS_LABELS,
  BENEFIT_PLAN_TYPE_LABELS,
  type BenefitCoverageLevel,
  type BenefitEnrollment,
  type BenefitEnrollmentStatus,
  type BenefitPlan,
} from "@/lib/types/benefit";
import type { VariantProps } from "class-variance-authority";

import {
  enrollInBenefit,
  resumeOwnEnrollment,
  terminateOwnEnrollment,
  updateOwnEnrollmentCoverage,
  waiveOwnEnrollment,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<BenefitEnrollmentStatus, BadgeVariant> = {
  enrolled: "success",
  waived: "secondary",
  terminated: "outline",
};

function formatMoney(n: number): string {
  return `$${n.toFixed(2)}`;
}

export function MyBenefitsManager({
  plans,
  enrollments,
}: {
  plans: BenefitPlan[];
  enrollments: BenefitEnrollment[];
}) {
  const [coverageDialog, setCoverageDialog] = useState<{
    plan: BenefitPlan;
    enrollment: BenefitEnrollment | null;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const enrollmentByPlan = new Map(enrollments.map((e) => [e.plan_id, e]));

  function handleWaive(enrollmentId: string) {
    startTransition(async () => {
      const result = await waiveOwnEnrollment(enrollmentId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Coverage waived");
    });
  }

  function handleResume(enrollmentId: string) {
    startTransition(async () => {
      const result = await resumeOwnEnrollment(enrollmentId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Enrollment resumed");
    });
  }

  function handleTerminate(enrollmentId: string) {
    startTransition(async () => {
      const result = await terminateOwnEnrollment(enrollmentId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Coverage terminated");
    });
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plan</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Your monthly cost</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-64" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={HeartPulse}
                    title="No benefit plans available"
                    description="Your company hasn't published any benefit plans yet."
                  />
                </TableCell>
              </TableRow>
            ) : (
              plans.map((plan) => {
                const enrollment = enrollmentByPlan.get(plan.id) ?? null;
                return (
                  <TableRow key={plan.id}>
                    <TableCell className="font-medium">{plan.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {BENEFIT_PLAN_TYPE_LABELS[plan.type]}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatMoney(plan.employee_cost)}/mo
                    </TableCell>
                    <TableCell>
                      {enrollment ? (
                        <div className="flex items-center gap-2">
                          <Badge variant={STATUS_BADGE_VARIANT[enrollment.status]}>
                            {BENEFIT_ENROLLMENT_STATUS_LABELS[enrollment.status]}
                          </Badge>
                          {enrollment.status === "enrolled" && (
                            <span className="text-xs text-muted-foreground">
                              {BENEFIT_COVERAGE_LEVEL_LABELS[enrollment.coverage_level]}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Not enrolled</span>
                      )}
                    </TableCell>
                    <TableCell className="space-x-2">
                      {!enrollment && (
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() => setCoverageDialog({ plan, enrollment: null })}
                        >
                          Enroll
                        </Button>
                      )}
                      {enrollment?.status === "enrolled" && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => setCoverageDialog({ plan, enrollment })}
                          >
                            Change coverage
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleWaive(enrollment.id)}
                          >
                            Waive
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleTerminate(enrollment.id)}
                          >
                            Terminate
                          </Button>
                        </>
                      )}
                      {enrollment?.status === "waived" && (
                        <>
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleResume(enrollment.id)}
                          >
                            Resume
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleTerminate(enrollment.id)}
                          >
                            Terminate
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {coverageDialog && (
        <CoverageDialog
          plan={coverageDialog.plan}
          enrollment={coverageDialog.enrollment}
          onOpenChange={(open) => !open && setCoverageDialog(null)}
        />
      )}
    </div>
  );
}

function CoverageDialog({
  plan,
  enrollment,
  onOpenChange,
}: {
  plan: BenefitPlan;
  enrollment: BenefitEnrollment | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [coverageLevel, setCoverageLevel] = useState<BenefitCoverageLevel>(
    enrollment?.coverage_level ?? "individual",
  );
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    startTransition(async () => {
      const result = enrollment
        ? await updateOwnEnrollmentCoverage(enrollment.id, { coverage_level: coverageLevel })
        : await enrollInBenefit(plan.id, { coverage_level: coverageLevel });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(enrollment ? "Coverage updated" : "Enrolled");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{enrollment ? "Change coverage" : `Enroll in ${plan.name}`}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <label className="text-sm font-medium">Coverage level</label>
          <Select
            items={BENEFIT_COVERAGE_LEVEL_LABELS}
            value={coverageLevel}
            onValueChange={(v) => setCoverageLevel((v as BenefitCoverageLevel) ?? "individual")}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="individual">Individual</SelectItem>
              <SelectItem value="family">Family</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? "Saving..." : enrollment ? "Save changes" : "Enroll"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
