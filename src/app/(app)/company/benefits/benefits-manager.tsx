"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HeartPulse, MoreHorizontal, Plus } from "lucide-react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  BENEFIT_ENROLLMENT_STATUS_LABELS,
  BENEFIT_PLAN_STATUS_LABELS,
  BENEFIT_PLAN_TYPE_LABELS,
  type BenefitEnrollmentStatus,
  type BenefitPlanStatus,
} from "@/lib/types/benefit";
import type { BenefitPlan } from "@/lib/types/benefit";
import { benefitPlanSchema, type BenefitPlanInput } from "@/lib/validations/benefit";
import type { VariantProps } from "class-variance-authority";

import type { EnrollmentRow, SelectableEmployee } from "./page";
import {
  archiveOrDeleteBenefitPlan,
  createBenefitPlan,
  enrollEmployeeInPlan,
  terminateEnrollment,
  updateBenefitPlan,
} from "./actions";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const PLAN_STATUS_BADGE_VARIANT: Record<BenefitPlanStatus, BadgeVariant> = {
  active: "success",
  inactive: "outline",
};

const ENROLLMENT_STATUS_BADGE_VARIANT: Record<BenefitEnrollmentStatus, BadgeVariant> = {
  enrolled: "success",
  waived: "secondary",
  terminated: "outline",
};

function formatMoney(n: number): string {
  return `$${n.toFixed(2)}`;
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function BenefitsManager({
  plans,
  enrollments,
  employees,
  usedByEnrollment,
}: {
  plans: BenefitPlan[];
  enrollments: EnrollmentRow[];
  employees: SelectableEmployee[];
  usedByEnrollment: Record<string, number>;
}) {
  return (
    <Tabs defaultValue="plans">
      <TabsList>
        <TabsTrigger value="plans">Plans</TabsTrigger>
        <TabsTrigger value="enrollments">Enrollments</TabsTrigger>
      </TabsList>
      <TabsContent value="plans">
        <PlansTab plans={plans} />
      </TabsContent>
      <TabsContent value="enrollments">
        <EnrollmentsTab
          enrollments={enrollments}
          plans={plans}
          employees={employees}
          usedByEnrollment={usedByEnrollment}
        />
      </TabsContent>
    </Tabs>
  );
}

function PlansTab({ plans }: { plans: BenefitPlan[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<BenefitPlan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<BenefitPlan | null>(null);
  const [isPending, startTransition] = useTransition();
  const [newFormNonce, setNewFormNonce] = useState(0);

  function openCreate() {
    setEditingPlan(null);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEdit(plan: BenefitPlan) {
    setEditingPlan(plan);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus />
          New plan
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Employee cost</TableHead>
              <TableHead>Employer cost</TableHead>
              <TableHead>Annual limit</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <EmptyState
                    icon={HeartPulse}
                    title="No benefit plans yet"
                    description="Create a plan to start enrolling employees in company benefits."
                  />
                </TableCell>
              </TableRow>
            ) : (
              plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell className="font-medium">{plan.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {BENEFIT_PLAN_TYPE_LABELS[plan.type]}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{plan.provider ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMoney(plan.employee_cost)}/mo
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMoney(plan.employer_cost)}/mo
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {plan.annual_limit !== null ? formatMoney(plan.annual_limit) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={PLAN_STATUS_BADGE_VARIANT[plan.status]}>
                      {BENEFIT_PLAN_STATUS_LABELS[plan.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(plan)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingPlan(plan)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PlanFormDialog
        key={editingPlan?.id ?? `new-${newFormNonce}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        plan={editingPlan}
      />

      <Dialog open={!!deletingPlan} onOpenChange={(open) => !open && setDeletingPlan(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete plan</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Delete <strong>{deletingPlan?.name}</strong>? If anyone has ever enrolled in it, it
            will be deactivated instead of deleted so their enrollment history is preserved.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingPlan(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  if (!deletingPlan) return;
                  const result = await archiveOrDeleteBenefitPlan(deletingPlan.id);
                  if ("error" in result) {
                    toast.error(result.error);
                  } else {
                    toast.success("Plan removed");
                    setDeletingPlan(null);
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

function PlanFormDialog({
  open,
  onOpenChange,
  plan,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: BenefitPlan | null;
}) {
  const [isPending, startTransition] = useTransition();

  const form = useForm({
    resolver: zodResolver(benefitPlanSchema),
    defaultValues: {
      name: plan?.name ?? "",
      type: plan?.type ?? "health",
      provider: plan?.provider ?? "",
      description: plan?.description ?? "",
      employee_cost: plan?.employee_cost ?? 0,
      employer_cost: plan?.employer_cost ?? 0,
      annual_limit: plan?.annual_limit ?? "",
      status: plan?.status ?? "active",
    },
  });

  function onSubmit(values: BenefitPlanInput) {
    startTransition(async () => {
      const result = plan ? await updateBenefitPlan(plan.id, values) : await createBenefitPlan(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(plan ? "Plan updated" : "Plan created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{plan ? "Edit plan" : "New plan"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Gold PPO" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select
                      items={BENEFIT_PLAN_TYPE_LABELS}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="health">Health</SelectItem>
                        <SelectItem value="dental">Dental</SelectItem>
                        <SelectItem value="vision">Vision</SelectItem>
                        <SelectItem value="life">Life Insurance</SelectItem>
                        <SelectItem value="retirement">Retirement</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="provider"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Provider (optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Blue Cross" {...field} />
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
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="employee_cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employee cost / mo</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0" {...field} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="employer_cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employer cost / mo</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0" {...field} value={field.value as number | string} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="annual_limit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Annual limit (optional)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="No limit"
                      {...field}
                      value={field.value as number | string}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select
                    items={BENEFIT_PLAN_STATUS_LABELS}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : plan ? "Save changes" : "Create plan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function EnrollmentsTab({
  enrollments,
  plans,
  employees,
  usedByEnrollment,
}: {
  enrollments: EnrollmentRow[];
  plans: BenefitPlan[];
  employees: SelectableEmployee[];
  usedByEnrollment: Record<string, number>;
}) {
  const [planId, setPlanId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [isPending, startTransition] = useTransition();

  const activePlans = plans.filter((p) => p.status === "active");

  function handleEnroll() {
    if (!planId || !employeeId) return;
    startTransition(async () => {
      const result = await enrollEmployeeInPlan(planId, employeeId);
      if ("error" in result) toast.error(result.error);
      else {
        toast.success("Employee enrolled");
        setPlanId("");
        setEmployeeId("");
      }
    });
  }

  function handleTerminate(enrollmentId: string) {
    startTransition(async () => {
      const result = await terminateEnrollment(enrollmentId);
      if ("error" in result) toast.error(result.error);
      else toast.success("Enrollment terminated");
    });
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-wrap gap-2">
        <Select
          items={Object.fromEntries(activePlans.map((p) => [p.id, p.name]))}
          value={planId}
          onValueChange={(v) => setPlanId(v ?? "")}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Choose a plan" />
          </SelectTrigger>
          <SelectContent>
            {activePlans.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          items={Object.fromEntries(employees.map((e) => [e.id, e.full_name ?? e.email]))}
          value={employeeId}
          onValueChange={(v) => setEmployeeId(v ?? "")}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Choose an employee" />
          </SelectTrigger>
          <SelectContent>
            {employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.full_name ?? e.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={handleEnroll} disabled={!planId || !employeeId || isPending}>
          Enroll
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Coverage</TableHead>
              <TableHead>Enrolled</TableHead>
              <TableHead>Usage</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {enrollments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={HeartPulse}
                    title="No enrollments yet"
                    description="Enroll an employee above, or they can self-enroll from their Benefits page."
                  />
                </TableCell>
              </TableRow>
            ) : (
              enrollments.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">
                    {e.employee?.full_name ?? e.employee?.email ?? "—"}
                  </TableCell>
                  <TableCell>{e.plan?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground capitalize">{e.coverage_level}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(e.enrolled_date)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {e.plan?.annual_limit != null
                      ? `${formatMoney(usedByEnrollment[e.id] ?? 0)} of ${formatMoney(e.plan.annual_limit)}`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={ENROLLMENT_STATUS_BADGE_VARIANT[e.status]}>
                      {BENEFIT_ENROLLMENT_STATUS_LABELS[e.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {e.status !== "terminated" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleTerminate(e.id)}
                      >
                        Terminate
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
