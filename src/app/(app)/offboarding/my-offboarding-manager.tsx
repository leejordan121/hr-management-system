"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Circle, DoorOpen } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  CHECKLIST_ITEMS,
  EXIT_TYPE_LABELS,
  OFFBOARDING_STATUS_LABELS,
  type Offboarding,
  type OffboardingStatus,
} from "@/lib/types/offboarding";
import { resignationSchema, type ResignationInput } from "@/lib/validations/offboarding";
import type { VariantProps } from "class-variance-authority";

import { submitResignation, withdrawOwnOffboarding } from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_BADGE_VARIANT: Record<OffboardingStatus, BadgeVariant> = {
  requested: "warning",
  active: "secondary",
  completed: "success",
  rejected: "destructive",
  withdrawn: "outline",
};

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function MyOffboardingManager({
  cases,
  selfId,
}: {
  cases: Offboarding[];
  selfId: string;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const openCase = cases.find((c) => c.status === "requested" || c.status === "active");
  const history = cases.filter((c) => c !== openCase);

  function handleWithdraw(caseId: string) {
    startTransition(async () => {
      const result = await withdrawOwnOffboarding(caseId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Request withdrawn");
    });
  }

  return (
    <div className="space-y-6">
      {openCase ? (
        <div className="rounded-lg border bg-card p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-medium">{EXIT_TYPE_LABELS[openCase.exit_type]}</h3>
                <Badge variant={STATUS_BADGE_VARIANT[openCase.status]}>
                  {OFFBOARDING_STATUS_LABELS[openCase.status]}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Last working day: {formatDate(openCase.last_working_day)}
              </p>
              {openCase.notice_date && (
                <p className="text-sm text-muted-foreground">
                  Notice given: {formatDate(openCase.notice_date)}
                </p>
              )}
              {openCase.reason && (
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                  {openCase.reason}
                </p>
              )}
            </div>
            {openCase.status === "requested" && openCase.initiated_by === selfId && (
              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => handleWithdraw(openCase.id)}
              >
                Withdraw
              </Button>
            )}
          </div>

          {openCase.status === "requested" && openCase.initiated_by !== selfId && (
            <p className="mt-3 text-xs text-muted-foreground">
              Submitted on your behalf by your manager, awaiting HR review.
            </p>
          )}

          {openCase.status === "active" && (
            <div className="mt-4 space-y-1.5 border-t pt-4">
              <p className="text-xs font-medium text-muted-foreground">Exit checklist</p>
              {CHECKLIST_ITEMS.map((item) => (
                <div key={item.key} className="flex items-center gap-2 text-sm">
                  {openCase.checklist[item.key] ? (
                    <CheckCircle2 className="size-4 text-success" />
                  ) : (
                    <Circle className="size-4 text-muted-foreground" />
                  )}
                  <span className={openCase.checklist[item.key] ? "" : "text-muted-foreground"}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg border bg-card p-4 shadow-sm">
          <EmptyState
            icon={DoorOpen}
            title="No open offboarding case"
            description="If you're planning to resign, you can submit your notice here."
          />
          <div className="mt-4 flex justify-center">
            <Button onClick={() => setFormOpen(true)}>Submit resignation</Button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-muted-foreground">History</p>
          <div className="space-y-2">
            {history.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg border bg-card p-3 text-sm shadow-sm"
              >
                <span>{EXIT_TYPE_LABELS[c.exit_type]}</span>
                <Badge variant={STATUS_BADGE_VARIANT[c.status]}>
                  {OFFBOARDING_STATUS_LABELS[c.status]}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      <ResignationFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}

function ResignationFormDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(resignationSchema),
    defaultValues: {
      reason: "",
      notice_date: "",
      last_working_day: "",
    },
  });

  function onSubmit(values: ResignationInput) {
    startTransition(async () => {
      const result = await submitResignation(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Resignation submitted");
      form.reset();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Submit resignation</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="notice_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notice date (optional)</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="last_working_day"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last working day</FormLabel>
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
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Submitting..." : "Submit resignation"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
