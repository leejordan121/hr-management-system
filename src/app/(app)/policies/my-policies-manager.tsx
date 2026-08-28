"use client";

import { Download, ScrollText } from "lucide-react";
import { useTranslations } from "next-intl";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CompanyPolicy, PolicyAcknowledgment } from "@/lib/types/policy";
import type { VariantProps } from "class-variance-authority";

import { acknowledgePolicy, getPolicyAttachmentUrl } from "../company/policies/actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

function formatDateTime(d: string): string {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function latestAcknowledgment(acks: PolicyAcknowledgment[]): PolicyAcknowledgment | null {
  return acks.reduce<PolicyAcknowledgment | null>((latest, a) => (!latest || a.version > latest.version ? a : latest), null);
}

export function MyPoliciesManager({
  policies,
  acknowledgmentsByPolicyId,
}: {
  policies: CompanyPolicy[];
  acknowledgmentsByPolicyId: Record<string, PolicyAcknowledgment[]>;
}) {
  const [viewingPolicy, setViewingPolicy] = useState<CompanyPolicy | null>(null);
  const t = useTranslations("modules.policies");
  const tc = useTranslations("common");

  function statusFor(policy: CompanyPolicy): { label: string; variant: BadgeVariant } {
    const ack = latestAcknowledgment(acknowledgmentsByPolicyId[policy.id] ?? []);
    if (ack && ack.version === policy.version) return { label: t("acknowledged"), variant: "success" };
    if (ack) return { label: t("needsReAcknowledgment"), variant: "warning" };
    return { label: t("needsAcknowledgment"), variant: "outline" };
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tc("title")}</TableHead>
              <TableHead>{tc("category")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {policies.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3}>
                  <EmptyState
                    icon={ScrollText}
                    title={t("noPoliciesPublished")}
                    description={t("noPoliciesPublishedDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              policies.map((policy) => {
                const status = statusFor(policy);
                return (
                  <TableRow key={policy.id} className="cursor-pointer" onClick={() => setViewingPolicy(policy)}>
                    <TableCell className="font-medium">{policy.title}</TableCell>
                    <TableCell className="text-muted-foreground">{policy.category ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {viewingPolicy && (
        <PolicyReadDialog
          policy={viewingPolicy}
          acknowledgment={latestAcknowledgment(acknowledgmentsByPolicyId[viewingPolicy.id] ?? [])}
          onOpenChange={(open) => !open && setViewingPolicy(null)}
        />
      )}
    </div>
  );
}

function PolicyReadDialog({
  policy,
  acknowledgment,
  onOpenChange,
}: {
  policy: CompanyPolicy;
  acknowledgment: PolicyAcknowledgment | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [isDownloading, setIsDownloading] = useState(false);
  const t = useTranslations("modules.policies");
  const tc = useTranslations("common");

  const needsAcknowledgment = !acknowledgment || acknowledgment.version < policy.version;

  async function handleViewAttachment() {
    setIsDownloading(true);
    const result = await getPolicyAttachmentUrl(policy.id);
    setIsDownloading(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  function handleAcknowledge() {
    startTransition(async () => {
      const result = await acknowledgePolicy(policy.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("policyAcknowledged"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{policy.title}</DialogTitle>
        </DialogHeader>
        {policy.body && <p className="max-h-96 overflow-y-auto whitespace-pre-wrap text-sm text-muted-foreground">{policy.body}</p>}
        {policy.attachment_path && (
          <Button type="button" variant="outline" size="sm" disabled={isDownloading} onClick={handleViewAttachment}>
            <Download />
            {t("viewAttachment")}
          </Button>
        )}
        {acknowledgment && !needsAcknowledgment && (
          <p className="text-sm text-muted-foreground">
            {t("acknowledgedOn", { date: formatDateTime(acknowledgment.acknowledged_at) })}
          </p>
        )}
        <DialogFooter>
          {needsAcknowledgment ? (
            <Button disabled={isPending} onClick={handleAcknowledge}>
              {isPending ? tc("saving") : t("iHaveReadThis")}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {tc("close")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
