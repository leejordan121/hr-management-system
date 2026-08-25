"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Share2, X } from "lucide-react";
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
import { EMPLOYEE_REFERRAL_STATUS_LABELS, type EmployeeReferralStatus } from "@/lib/types/referral";
import { referralReviewSchema, type ReferralReviewInput } from "@/lib/validations/referral";
import type { VariantProps } from "class-variance-authority";

import type { ReviewReferralRow } from "./page";
import { convertReferralToCandidate, declineReferral, getReferralResumeUrlAdmin } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<EmployeeReferralStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  converted: "success",
  declined: "destructive",
};

export function ReferralsReviewManager({ referrals }: { referrals: ReviewReferralRow[] }) {
  const [reviewing, setReviewing] = useState<{
    referral: ReviewReferralRow;
    action: "convert" | "decline";
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const reviewable = referrals.filter((r) => r.status === "submitted");
  const rest = referrals.filter((r) => r.status !== "submitted" && r.status !== "draft");

  function handleViewResume(referralId: string) {
    startTransition(async () => {
      const result = await getReferralResumeUrlAdmin(referralId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Referrer</TableHead>
              <TableHead>Candidate</TableHead>
              <TableHead>Position</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-40" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {referrals.filter((r) => r.status !== "draft").length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={Share2}
                    title="No referrals yet"
                    description="Submitted employee referrals will show up here."
                  />
                </TableCell>
              </TableRow>
            ) : (
              [...reviewable, ...rest].map((referral) => (
                <TableRow key={referral.id}>
                  <TableCell className="font-medium">
                    {referral.referrer?.full_name ?? referral.referrer?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {referral.candidate_name} · {referral.candidate_email}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {referral.job_positions?.title ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[referral.status]}>
                      {EMPLOYEE_REFERRAL_STATUS_LABELS[referral.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {referral.resume_path && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleViewResume(referral.id)}
                        >
                          Resume
                        </Button>
                      )}
                      {referral.status === "submitted" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setReviewing({ referral, action: "convert" })}
                          >
                            <Check className="text-success" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setReviewing({ referral, action: "decline" })}
                          >
                            <X className="text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {reviewing && (
        <ReviewDialog
          key={reviewing.referral.id}
          referral={reviewing.referral}
          action={reviewing.action}
          onOpenChange={(open) => !open && setReviewing(null)}
        />
      )}
    </div>
  );
}

function ReviewDialog({
  referral,
  action,
  onOpenChange,
}: {
  referral: ReviewReferralRow;
  action: "convert" | "decline";
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(referralReviewSchema),
    defaultValues: { review_notes: "" },
  });

  function onSubmit(values: ReferralReviewInput) {
    startTransition(async () => {
      const result =
        action === "convert"
          ? await convertReferralToCandidate(referral.id, values)
          : await declineReferral(referral.id, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(action === "convert" ? "Referral converted to candidate" : "Referral declined");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {action === "convert" ? "Convert to candidate" : "Decline"} referral
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {referral.referrer?.full_name ?? referral.referrer?.email} referred{" "}
          {referral.candidate_name} for {referral.job_positions?.title ?? "a position"}.
        </p>
        {referral.notes && <p className="rounded-md bg-muted p-3 text-sm">{referral.notes}</p>}
        {action === "convert" && (
          <p className="text-sm text-muted-foreground">
            This creates a new candidate in the {referral.job_positions?.title ?? "position"} pipeline.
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
                variant={action === "decline" ? "destructive" : "default"}
                disabled={isPending}
              >
                {isPending ? "Saving..." : action === "convert" ? "Convert" : "Decline"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
