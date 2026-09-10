"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Send, Share2, Trash2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { MAX_DOCUMENT_FILE_SIZE_BYTES } from "@/lib/documents/file-size";
import type { CandidateStatus } from "@/lib/types/recruitment";
import type { EmployeeReferralStatus } from "@/lib/types/referral";
import { employeeReferralSchema, type EmployeeReferralInput } from "@/lib/validations/referral";
import type { VariantProps } from "class-variance-authority";

import type { MyReferralRow, SelectablePosition } from "./page";
import {
  deleteReferral,
  getOwnReferralResumeUrl,
  saveReferral,
  submitReferral,
  withdrawReferral,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<EmployeeReferralStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "warning",
  converted: "success",
  declined: "destructive",
};

export function MyReferralsManager({
  referrals,
  positions,
}: {
  referrals: MyReferralRow[];
  positions: SelectablePosition[];
}) {
  const t = useTranslations("modules.referrals");
  const tc = useTranslations("common");
  const tStatus = useTranslations("statusLabels.employeeReferralStatus");
  const tCandidateStatus = useTranslations("statusLabels.candidateStatus");
  const [formOpen, setFormOpen] = useState(false);
  const [editingReferral, setEditingReferral] = useState<MyReferralRow | null>(null);
  const [deletingReferral, setDeletingReferral] = useState<MyReferralRow | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingReferral(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(referral: MyReferralRow) {
    setEditingReferral(referral);
    setFormOpen(true);
  }

  function handleViewResume(referralId: string) {
    startTransition(async () => {
      const result = await getOwnReferralResumeUrl(referralId);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={openCreate} disabled={positions.length === 0}>
          <Share2 />
          {t("newReferral")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("position")}</TableHead>
              <TableHead>{t("candidate")}</TableHead>
              <TableHead>{tc("status")}</TableHead>
              <TableHead>{t("pipeline")}</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {referrals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={Share2}
                    title={t("noReferralsTitle")}
                    description={t("noReferralsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              referrals.map((referral) => (
                <TableRow key={referral.id}>
                  <TableCell className="font-medium">
                    {referral.job_positions?.title ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{referral.candidate_name}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[referral.status]}>
                      {tStatus(referral.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {referral.candidates?.status
                      ? tCandidateStatus(referral.candidates.status as CandidateStatus)
                      : "—"}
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
                          {t("resume")}
                        </Button>
                      )}
                      {referral.status === "draft" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEdit(referral)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await submitReferral(referral.id);
                                if ("error" in result) toast.error(result.error);
                                else toast.success(t("referralSubmitted"));
                              })
                            }
                          >
                            <Send />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeletingReferral(referral)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        </>
                      )}
                      {referral.status === "submitted" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const result = await withdrawReferral(referral.id);
                              if ("error" in result) toast.error(result.error);
                              else toast.success(t("referralWithdrawn"));
                            })
                          }
                        >
                          <Undo2 />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ReferralFormDialog
        key={editingReferral?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        referral={editingReferral}
        positions={positions}
      />

      <Dialog open={!!deletingReferral} onOpenChange={(open) => !open && setDeletingReferral(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteReferral")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("deleteConfirm")}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingReferral(null)} disabled={isPending}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingReferral) return;
                  const result = await deleteReferral(deletingReferral.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success(t("referralDeleted"));
                    setDeletingReferral(null);
                  }
                })
              }
            >
              {tc("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReferralFormDialog({
  open,
  onOpenChange,
  referral,
  positions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  referral: MyReferralRow | null;
  positions: SelectablePosition[];
}) {
  const t = useTranslations("modules.referrals");
  const tc = useTranslations("common");
  const [isPending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);

  const positionItems = Object.fromEntries(positions.map((p) => [p.id, p.title]));

  const form = useForm({
    resolver: zodResolver(employeeReferralSchema),
    defaultValues: {
      job_position_id: referral?.job_position_id ?? "",
      candidate_name: referral?.candidate_name ?? "",
      candidate_email: referral?.candidate_email ?? "",
      candidate_phone: referral?.candidate_phone ?? "",
      notes: referral?.notes ?? "",
    },
  });

  function submitForm(values: EmployeeReferralInput, submit: boolean) {
    if (file && file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
      toast.error(t("fileTooLarge"));
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("job_position_id", values.job_position_id);
      formData.set("candidate_name", values.candidate_name);
      formData.set("candidate_email", values.candidate_email);
      formData.set("candidate_phone", values.candidate_phone ?? "");
      formData.set("notes", values.notes ?? "");
      if (file) formData.set("resume", file);

      const result = await saveReferral(referral?.id ?? null, formData, submit);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(submit ? t("referralSubmitted") : t("draftSaved"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{referral ? t("editReferral") : t("newReferral")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
            <FormField
              control={form.control}
              name="job_position_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("position")}</FormLabel>
                  <Select
                    items={positionItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("choosePosition")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {positions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="candidate_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("candidateName")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="candidate_email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("candidateEmail")}</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder={t("emailPlaceholder")} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="candidate_phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("phoneOptional")}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("whyReferring")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("resumeOptional")}</label>
              <Input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => {
                  const selected = e.target.files?.[0] ?? null;
                  if (selected && selected.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
                    toast.error(t("fileTooLarge"));
                    e.target.value = "";
                    setFile(null);
                    return;
                  }
                  setFile(selected);
                }}
              />
              {referral?.resume_path && !file && (
                <p className="text-xs text-muted-foreground">{t("resumeAlreadyAttached")}</p>
              )}
            </div>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, false))}
              >
                {t("saveAsDraft")}
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={form.handleSubmit((values) => submitForm(values, true))}
              >
                {isPending ? tc("saving") : t("saveAndSubmit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
