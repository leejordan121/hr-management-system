"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, HeartPulse, X } from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { BENEFIT_CLAIM_STATUS_LABELS, type BenefitClaimStatus } from "@/lib/types/benefit";
import {
  benefitClaimReviewSchema,
  type BenefitClaimReviewInput,
} from "@/lib/validations/benefit";
import type { VariantProps } from "class-variance-authority";

import type { ReviewClaimRow } from "./page";
import { reviewBenefitClaim } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<BenefitClaimStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
};

function formatDate(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatMoney(n: number): string {
  return `$${n.toFixed(2)}`;
}

export function BenefitClaimsReviewManager({
  claims,
  approvedByEnrollment,
}: {
  claims: ReviewClaimRow[];
  approvedByEnrollment: Record<string, number>;
}) {
  const [reviewing, setReviewing] = useState<{
    claim: ReviewClaimRow;
    action: "approved" | "rejected";
  } | null>(null);

  const reviewable = claims.filter((c) => c.status === "submitted");
  const rest = claims.filter((c) => c.status !== "submitted");

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {claims.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={HeartPulse}
                    title="No claims yet"
                    description="Submitted benefit claims from the company will show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              [...reviewable, ...rest].map((claim) => (
                <TableRow key={claim.id}>
                  <TableCell className="font-medium">
                    {claim.employee?.full_name ?? claim.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {claim.benefit_enrollments?.benefit_plans?.name ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(claim.claim_date)}
                  </TableCell>
                  <TableCell>{formatMoney(claim.amount)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[claim.status]}>
                      {BENEFIT_CLAIM_STATUS_LABELS[claim.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {claim.status === "submitted" && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setReviewing({ claim, action: "approved" })}
                        >
                          <Check className="text-success" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setReviewing({ claim, action: "rejected" })}
                        >
                          <X className="text-destructive" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {reviewing && (
        <ReviewDialog
          key={reviewing.claim.id}
          claim={reviewing.claim}
          action={reviewing.action}
          approvedSoFar={approvedByEnrollment[reviewing.claim.enrollment_id] ?? 0}
          onOpenChange={(open) => !open && setReviewing(null)}
        />
      )}
    </div>
  );
}

function ReviewDialog({
  claim,
  action,
  approvedSoFar,
  onOpenChange,
}: {
  claim: ReviewClaimRow;
  action: "approved" | "rejected";
  approvedSoFar: number;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(benefitClaimReviewSchema),
    defaultValues: { status: action, review_notes: "" },
  });

  function onSubmit(values: BenefitClaimReviewInput) {
    startTransition(async () => {
      const result = await reviewBenefitClaim(claim.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(action === "approved" ? "Claim approved" : "Claim rejected");
      onOpenChange(false);
    });
  }

  const employeeName = claim.employee?.full_name ?? claim.employee?.email;
  const limit = claim.benefit_enrollments?.benefit_plans?.annual_limit ?? null;
  const wouldBeUsed = approvedSoFar + claim.amount;
  const overLimit = limit !== null && wouldBeUsed > limit;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{action === "approved" ? "Approve" : "Reject"} benefit claim</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {claim.benefit_enrollments?.benefit_plans?.name ?? "Benefit"} ·{" "}
          {formatDate(claim.claim_date)} · {formatMoney(claim.amount)}
        </p>
        {claim.description && (
          <p className="rounded-md bg-muted p-3 text-sm">{claim.description}</p>
        )}
        {limit !== null && (
          <p className={`text-sm ${overLimit ? "font-medium text-destructive" : "text-muted-foreground"}`}>
            Approving would bring usage to {formatMoney(wouldBeUsed)} of {formatMoney(limit)}
            {overLimit ? " — over the plan's annual limit." : "."}
          </p>
        )}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="review_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="submit"
                variant={action === "rejected" ? "destructive" : "default"}
                disabled={isPending}
              >
                {isPending ? "Saving..." : action === "approved" ? "Approve" : "Reject"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
