"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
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
import type { Promotion } from "@/lib/types/promotion";
import { promotionSchema, type PromotionInput } from "@/lib/validations/promotion";

import { createPromotion } from "./promotions-actions";

export type PromotionRow = Promotion & {
  approver: { full_name: string | null; email: string } | null;
};

function formatDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatMoney(n: number | null): string {
  return n === null ? "—" : `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PromotionsManager({
  employeeId,
  currentJobTitle,
  currentSalary,
  promotions,
}: {
  employeeId: string;
  currentJobTitle: string | null;
  currentSalary: number | null;
  promotions: PromotionRow[];
}) {
  const t = useTranslations("modules.employeeDirectory.promotions");
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen(true)}>
          <Plus />
          {t("newPromotion")}
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("effectiveDate")}</TableHead>
              <TableHead>{t("position")}</TableHead>
              <TableHead>{t("salary")}</TableHead>
              <TableHead>{t("reason")}</TableHead>
              <TableHead>{t("approvedBy")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {promotions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    icon={TrendingUp}
                    title={t("noPromotionsTitle")}
                    description={t("noPromotionsDescription")}
                  />
                </TableCell>
              </TableRow>
            ) : (
              promotions.map((promo) => (
                <TableRow key={promo.id}>
                  <TableCell className="text-muted-foreground">
                    {formatDate(promo.effective_date)}
                  </TableCell>
                  <TableCell className="font-medium">
                    {promo.previous_position ? `${promo.previous_position} → ` : ""}
                    {promo.new_position}
                  </TableCell>
                  <TableCell>
                    {promo.previous_salary !== null ? `${formatMoney(promo.previous_salary)} → ` : ""}
                    {formatMoney(promo.new_salary)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{promo.reason ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {promo.approver?.full_name ?? promo.approver?.email ?? "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PromotionFormDialog
        key={formOpen ? "open" : "closed"}
        open={formOpen}
        onOpenChange={setFormOpen}
        employeeId={employeeId}
        currentJobTitle={currentJobTitle}
        currentSalary={currentSalary}
      />
    </div>
  );
}

function PromotionFormDialog({
  open,
  onOpenChange,
  employeeId,
  currentJobTitle,
  currentSalary,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  currentJobTitle: string | null;
  currentSalary: number | null;
}) {
  const t = useTranslations("modules.employeeDirectory.promotions");
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(promotionSchema),
    defaultValues: {
      new_position: currentJobTitle ?? "",
      new_salary: currentSalary ?? 0,
      effective_date: new Date().toISOString().slice(0, 10),
      reason: "",
    },
  });

  function onSubmit(values: PromotionInput) {
    startTransition(async () => {
      const result = await createPromotion(employeeId, values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("promotionRecorded"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("newPromotion")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="new_position"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("newPosition")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("positionPlaceholder")} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="new_salary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("newSalary")}</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" step="0.01" min={0} value={field.value as number} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="effective_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("effectiveDate")}</FormLabel>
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
                  <FormLabel>{t("reasonOptional")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? t("recording") : t("recordPromotion")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
