"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, HeartPulse, Search, SearchX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { BenefitClaimStatus } from "@/lib/types/benefit";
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
  const t = useTranslations("modules.benefits.review");
  const tb = useTranslations("modules.benefits");
  const tc = useTranslations("common");
  const tClaimStatus = useTranslations("statusLabels.expense");
  const [reviewing, setReviewing] = useState<{
    claim: ReviewClaimRow;
    action: "approved" | "rejected";
  } | null>(null);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return claims;
    return claims.filter((c) => {
      const name = c.employee?.full_name?.toLowerCase() ?? "";
      const email = c.employee?.email?.toLowerCase() ?? "";
      const employeeNumber = c.employee?.employee_number?.toLowerCase() ?? "";
      return name.includes(query) || email.includes(query) || employeeNumber.includes(query);
    });
  }, [claims, search]);

  const reviewable = filtered.filter((c) => c.status === "submitted");
  const rest = filtered.filter((c) => c.status !== "submitted");

  return (
    <div className="space-y-4">
      <div className="relative w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={tc("searchEmployeePlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("employee")}</TableHead>
              <TableHead>{t("employeeId")}</TableHead>
              <TableHead>{tb("plan")}</TableHead>
              <TableHead>{tb("date")}</TableHead>
              <TableHead>{tb("amount")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  {claims.length === 0 ? (
                    <EmptyState
                      icon={HeartPulse}
                      title={t("noClaimsTitle")}
                      description={t("noClaimsDescription")}
                    />
                  ) : (
                    <EmptyState
                      icon={SearchX}
                      title={tc("noMatchesTitle")}
                      description={tc("noMatchesDescription")}
                    />
                  )}
                </TableCell>
              </TableRow>
            ) : (
              [...reviewable, ...rest].map((claim) => (
                <TableRow key={claim.id}>
                  <TableCell className="font-medium">
                    {claim.employee?.full_name ?? claim.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {claim.employee?.employee_number ?? "—"}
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
                      {tClaimStatus(claim.status)}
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
  const t = useTranslations("modules.benefits.review");
  const tc = useTranslations("common");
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
      toast.success(action === "approved" ? t("claimApproved") : t("claimRejected"));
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
          <DialogTitle>{action === "approved" ? t("approveBenefitClaim") : t("rejectBenefitClaim")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {employeeName} · {claim.benefit_enrollments?.benefit_plans?.name ?? t("benefit")} ·{" "}
          {formatDate(claim.claim_date)} · {formatMoney(claim.amount)}
        </p>
        {claim.description && (
          <p className="rounded-md bg-muted p-3 text-sm">{claim.description}</p>
        )}
        {limit !== null && (
          <p className={`text-sm ${overLimit ? "font-medium text-destructive" : "text-muted-foreground"}`}>
            {t("approvingWouldBring", { used: formatMoney(wouldBeUsed), limit: formatMoney(limit) })}
            {overLimit ? t("overLimit") : "."}
          </p>
        )}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="review_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("notesOptional")}</FormLabel>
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
                {isPending ? tc("saving") : action === "approved" ? t("approve") : t("reject")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
