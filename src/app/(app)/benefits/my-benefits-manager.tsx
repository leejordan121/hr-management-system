"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HeartPulse, Pencil, Send, Trash2, Undo2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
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
import { Textarea } from "@/components/ui/textarea";
import {
  BENEFIT_CLAIM_STATUS_LABELS,
  BENEFIT_COVERAGE_LEVEL_LABELS,
  BENEFIT_ENROLLMENT_STATUS_LABELS,
  BENEFIT_PLAN_TYPE_LABELS,
  type BenefitClaim,
  type BenefitClaimStatus,
  type BenefitCoverageLevel,
  type BenefitEnrollment,
  type BenefitEnrollmentStatus,
  type BenefitPlan,
} from "@/lib/types/benefit";
import { benefitClaimSchema, type BenefitClaimInput } from "@/lib/validations/benefit";
import type { VariantProps } from "class-variance-authority";

import {
  deleteBenefitClaim,
  enrollInBenefit,
  resumeOwnEnrollment,
  saveBenefitClaim,
  submitBenefitClaim,
  terminateOwnEnrollment,
  updateOwnEnrollmentCoverage,
  waiveOwnEnrollment,
  withdrawBenefitClaim,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<BenefitEnrollmentStatus, BadgeVariant> = {
  enrolled: "success",
  waived: "secondary",
  terminated: "outline",
};

const CLAIM_STATUS_BADGE_VARIANT: Record<BenefitClaimStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
};

function formatMoney(n: number): string {
  return `$${n.toFixed(2)}`;
}

function formatDate(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function MyBenefitsManager({
  plans,
  enrollments,
  claims,
  usedByEnrollment,
}: {
  plans: BenefitPlan[];
  enrollments: BenefitEnrollment[];
  claims: BenefitClaim[];
  usedByEnrollment: Record<string, number>;
}) {
  const [coverageDialog, setCoverageDialog] = useState<{
    plan: BenefitPlan;
    enrollment: BenefitEnrollment | null;
  } | null>(null);
  const [claimFormOpen, setClaimFormOpen] = useState(false);
  const [editingClaim, setEditingClaim] = useState<BenefitClaim | null>(null);
  const [deletingClaim, setDeletingClaim] = useState<BenefitClaim | null>(null);
  const [newClaimNonce, setNewClaimNonce] = useState(0);
  const [isPending, startTransition] = useTransition();

  const enrollmentByPlan = new Map(enrollments.map((e) => [e.plan_id, e]));
  const planById = new Map(plans.map((p) => [p.id, p]));
  const enrollmentById = new Map(enrollments.map((e) => [e.id, e]));
  const enrolledPlans = plans.filter((p) => enrollmentByPlan.get(p.id)?.status === "enrolled");

  function openNewClaim() {
    setEditingClaim(null);
    setNewClaimNonce((n) => n + 1);
    setClaimFormOpen(true);
  }

  function openEditClaim(claim: BenefitClaim) {
    setEditingClaim(claim);
    setClaimFormOpen(true);
  }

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
                        <div className="space-y-1">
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
                          {enrollment.status === "enrolled" && plan.annual_limit !== null && (
                            <p className="text-xs text-muted-foreground">
                              {formatMoney(usedByEnrollment[enrollment.id] ?? 0)} of{" "}
                              {formatMoney(plan.annual_limit)} used
                            </p>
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

      <div className="flex items-center justify-between pt-4">
        <h2 className="text-lg font-medium">My Claims</h2>
        <Button onClick={openNewClaim} disabled={enrolledPlans.length === 0}>
          New claim
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plan</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {claims.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={HeartPulse}
                    title="No claims yet"
                    description="Submit a claim once you've used a benefit and it'll show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              claims.map((claim) => {
                const enrollment = enrollmentById.get(claim.enrollment_id);
                const plan = enrollment ? planById.get(enrollment.plan_id) : undefined;
                return (
                  <TableRow key={claim.id}>
                    <TableCell className="font-medium">{plan?.name ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(claim.claim_date)}
                    </TableCell>
                    <TableCell>{formatMoney(claim.amount)}</TableCell>
                    <TableCell className="max-w-64 truncate text-muted-foreground">
                      {claim.description ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={CLAIM_STATUS_BADGE_VARIANT[claim.status]}>
                        {BENEFIT_CLAIM_STATUS_LABELS[claim.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {claim.status === "draft" && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEditClaim(claim)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  const result = await submitBenefitClaim(claim.id);
                                  if ("error" in result) toast.error(result.error);
                                  else toast.success("Claim submitted");
                                })
                              }
                            >
                              <Send />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setDeletingClaim(claim)}
                            >
                              <Trash2 className="text-destructive" />
                            </Button>
                          </>
                        )}
                        {claim.status === "submitted" && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await withdrawBenefitClaim(claim.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success("Claim withdrawn to draft");
                              })
                            }
                          >
                            <Undo2 />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <ClaimFormDialog
        key={editingClaim?.id ?? `new-${newClaimNonce}`}
        open={claimFormOpen}
        onOpenChange={setClaimFormOpen}
        claim={editingClaim}
        enrolledPlans={enrolledPlans}
        enrollmentByPlan={enrollmentByPlan}
      />

      <Dialog open={!!deletingClaim} onOpenChange={(open) => !open && setDeletingClaim(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete claim</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete this draft claim? This can&apos;t be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingClaim(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingClaim) return;
                  const result = await deleteBenefitClaim(deletingClaim.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Claim deleted");
                    setDeletingClaim(null);
                  }
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ClaimFormDialog({
  open,
  onOpenChange,
  claim,
  enrolledPlans,
  enrollmentByPlan,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  claim: BenefitClaim | null;
  enrolledPlans: BenefitPlan[];
  enrollmentByPlan: Map<string, BenefitEnrollment>;
}) {
  const [isPending, startTransition] = useTransition();

  const planItems = Object.fromEntries(
    enrolledPlans.map((p) => [enrollmentByPlan.get(p.id)!.id, p.name]),
  );

  const form = useForm({
    resolver: zodResolver(benefitClaimSchema),
    defaultValues: {
      enrollment_id: claim?.enrollment_id ?? "",
      amount: claim?.amount ?? undefined,
      claim_date: claim?.claim_date ?? "",
      description: claim?.description ?? "",
    },
  });

  function submitForm(values: BenefitClaimInput, submit: boolean) {
    startTransition(async () => {
      const result = await saveBenefitClaim(claim?.id ?? null, values, submit);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(submit ? "Claim submitted" : "Draft saved");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{claim ? "Edit claim" : "New claim"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4">
            <FormField
              control={form.control}
              name="enrollment_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Plan</FormLabel>
                  <Select
                    items={planItems}
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!!claim}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Choose a plan" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {enrolledPlans.map((p) => (
                        <SelectItem key={p.id} value={enrollmentByPlan.get(p.id)!.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min={0}
                        step={0.01}
                        value={field.value as number}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="claim_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, false))}
              >
                Save as draft
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, true))}
              >
                {isPending ? "Saving..." : "Save & submit"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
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
