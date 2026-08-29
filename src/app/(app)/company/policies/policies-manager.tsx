"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, MoreHorizontal, Plus, ScrollText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { Badge, type badgeVariants } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import type { CompanyPolicy, PolicyAcknowledgment, PolicyStatus } from "@/lib/types/policy";
import { policyFormSchema, type PolicyFormValues } from "@/lib/validations/policy";
import type { VariantProps } from "class-variance-authority";

import type { PolicyEmployee } from "./page";
import {
  archiveOrDeletePolicy,
  createPolicy,
  getPolicyAttachmentUrl,
  publishPolicy,
  updatePolicy,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<PolicyStatus, BadgeVariant> = {
  draft: "outline",
  published: "success",
  archived: "secondary",
};

function formatDateTime(d: string): string {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function PoliciesManager({
  policies,
  employees,
  acknowledgmentsByPolicyId,
}: {
  policies: CompanyPolicy[];
  employees: PolicyEmployee[];
  acknowledgmentsByPolicyId: Record<string, PolicyAcknowledgment[]>;
}) {
  const t = useTranslations("modules.company.policies");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.policyStatus");
  const [formOpen, setFormOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<CompanyPolicy | null>(null);
  const [viewingPolicy, setViewingPolicy] = useState<CompanyPolicy | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingPolicy(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function acknowledgedCount(policy: CompanyPolicy): number {
    return (acknowledgmentsByPolicyId[policy.id] ?? []).filter((a) => a.version === policy.version).length;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          {t("newPolicy")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("title")}</TableHead>
              <TableHead>{t("category")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead>{t("mandatory")}</TableHead>
              <TableHead>{t("version")}</TableHead>
              <TableHead>{t("acknowledged")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {policies.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={ScrollText}
                    title={t("noPoliciesTitle")}
                    description={t("noPoliciesDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              policies.map((policy) => (
                <TableRow key={policy.id} className="cursor-pointer" onClick={() => setViewingPolicy(policy)}>
                  <TableCell className="font-medium">{policy.title}</TableCell>
                  <TableCell className="text-muted-foreground">{policy.category ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[policy.status]}>
                      {tStatus(policy.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{policy.is_mandatory ? tc("yes") : tc("no")}</TableCell>
                  <TableCell className="text-muted-foreground">v{policy.version}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {policy.status === "published" ? `${acknowledgedCount(policy)} / ${employees.length}` : "—"}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setEditingPolicy(policy);
                            setFormOpen(true);
                          }}
                        >
                          {tc("edit")}
                        </DropdownMenuItem>
                        {policy.status === "draft" && (
                          <DropdownMenuItem
                            onClick={() =>
                              startTransition(async () => {
                                const result = await publishPolicy(policy.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success(t("policyPublished"));
                              })
                            }
                          >
                            {t("publish")}
                          </DropdownMenuItem>
                        )}
                        {policy.status !== "archived" && (
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await archiveOrDeletePolicy(policy.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success(t("policyRemoved"));
                              })
                            }
                          >
                            {tc("delete")}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PolicyFormDialog
        key={editingPolicy?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        policy={editingPolicy}
      />

      {viewingPolicy && (
        <PolicyDetailDialog
          policy={policies.find((p) => p.id === viewingPolicy.id) ?? viewingPolicy}
          employees={employees}
          acknowledgments={acknowledgmentsByPolicyId[viewingPolicy.id] ?? []}
          onOpenChange={(open) => !open && setViewingPolicy(null)}
        />
      )}
    </div>
  );
}

function PolicyFormDialog({
  open,
  onOpenChange,
  policy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy: CompanyPolicy | null;
}) {
  const t = useTranslations("modules.company.policies");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);

  const form = useForm({
    resolver: zodResolver(policyFormSchema),
    defaultValues: {
      title: policy?.title ?? "",
      category: policy?.category ?? "",
      body: policy?.body ?? "",
      is_mandatory: policy?.is_mandatory ?? true,
    },
  });

  function onSubmit(values: PolicyFormValues) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("title", values.title);
      formData.set("category", values.category ?? "");
      formData.set("body", values.body ?? "");
      formData.set("is_mandatory", values.is_mandatory ? "true" : "false");
      if (file) formData.set("attachment", file);

      const result = policy ? await updatePolicy(policy.id, formData) : await createPolicy(formData);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(policy ? t("policyUpdated") : t("policyCreated"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{policy ? t("editPolicy") : t("newPolicy")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("title")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("titlePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("category")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("categoryPlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("body")}</FormLabel>
                  <FormControl>
                    <Textarea rows={6} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-1.5">
              <FormLabel>{t("attachmentOptional")}</FormLabel>
              <div className="flex items-center gap-2">
                <Input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                {policy?.attachment_path && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const result = await getPolicyAttachmentUrl(policy.id);
                      if ("error" in result) toast.error(result.error);
                      else window.open(result.url, "_blank", "noopener,noreferrer");
                    }}
                  >
                    <Download />
                    {t("viewCurrent")}
                  </Button>
                )}
              </div>
            </div>
            <FormField
              control={form.control}
              name="is_mandatory"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <FormLabel className="font-normal">{t("mandatoryHint")}</FormLabel>
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? tc("saving") : policy ? tc("saveChanges") : t("createPolicy")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function PolicyDetailDialog({
  policy,
  employees,
  acknowledgments,
  onOpenChange,
}: {
  policy: CompanyPolicy;
  employees: PolicyEmployee[];
  acknowledgments: PolicyAcknowledgment[];
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("modules.company.policies");
  const tc = useTranslations("common");
  const [isDownloading, setIsDownloading] = useState(false);
  const ackByEmployeeId = new Map<string, PolicyAcknowledgment>();
  for (const ack of acknowledgments) {
    const existing = ackByEmployeeId.get(ack.employee_id);
    if (!existing || ack.version > existing.version) ackByEmployeeId.set(ack.employee_id, ack);
  }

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

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{policy.title}</DialogTitle>
        </DialogHeader>
        {policy.body && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{policy.body}</p>}
        {policy.attachment_path && (
          <Button type="button" variant="outline" size="sm" disabled={isDownloading} onClick={handleViewAttachment}>
            <Download />
            {t("viewAttachment")}
          </Button>
        )}

        {policy.status === "published" && (
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tc("employee")}</TableHead>
                  <TableHead>{tc("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((employee) => {
                  const ack = ackByEmployeeId.get(employee.id);
                  let label = t("notYetAcknowledged");
                  let variant: BadgeVariant = "outline";
                  if (ack && ack.version === policy.version) {
                    label = t("acknowledgedOn", { date: formatDateTime(ack.acknowledged_at) });
                    variant = "success";
                  } else if (ack) {
                    label = t("needsReAcknowledgment");
                    variant = "warning";
                  }
                  return (
                    <TableRow key={employee.id}>
                      <TableCell className="font-medium">{employee.full_name ?? employee.email}</TableCell>
                      <TableCell>
                        <Badge variant={variant}>{label}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
