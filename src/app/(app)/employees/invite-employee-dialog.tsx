"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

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
import type { Branch, Department } from "@/lib/types/company";
import type { Employee } from "@/lib/types/employee";
import {
  ASSIGNABLE_ROLE_VALUES,
  EMPLOYMENT_TYPE_VALUES,
  inviteEmployeeSchema,
  type InviteEmployeeInput,
} from "@/lib/validations/employee";

import { inviteEmployee } from "./actions";

const NONE = "__none__";

export function InviteEmployeeDialog({
  open,
  onOpenChange,
  branches,
  departments,
  managers,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  branches: Branch[];
  departments: Department[];
  managers: Employee[];
}) {
  const t = useTranslations("modules.employeeDirectory.invite");
  const tEmploymentType = useTranslations("statusLabels.employmentType");
  const tRole = useTranslations("statusLabels.role");
  const [isPending, startTransition] = useTransition();

  // Base UI's <Select.Value> needs an explicit value->label map — see
  // employee-directory.tsx for the full explanation.
  const departmentItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(departments.map((d) => [d.id, d.name])),
    }),
    [departments, t],
  );
  const branchItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(branches.map((b) => [b.id, b.name])),
    }),
    [branches, t],
  );
  const managerItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(
        managers.map((m) => [m.id, m.full_name ?? m.email]),
      ),
    }),
    [managers, t],
  );
  const employmentTypeItems = useMemo(
    () => ({
      [NONE]: t("none"),
      ...Object.fromEntries(EMPLOYMENT_TYPE_VALUES.map((type) => [type, tEmploymentType(type)])),
    }),
    [t, tEmploymentType],
  );
  const roleItems = useMemo(
    () => Object.fromEntries(ASSIGNABLE_ROLE_VALUES.map((role) => [role, tRole(role)])),
    [tRole],
  );

  const form = useForm({
    resolver: zodResolver(inviteEmployeeSchema),
    defaultValues: {
      email: "",
      full_name: "",
      role: "employee" as const,
      job_title: "",
      branch_id: "",
      department_id: "",
      manager_id: "",
      employment_type: "",
      joining_date: "",
    },
  });

  function onSubmit(values: InviteEmployeeInput) {
    startTransition(async () => {
      const result = await inviteEmployee(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(t("inviteSent"));
      form.reset();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("addEmployee")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("fullName")}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("email")}</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="job_title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("jobTitle")}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("role")}</FormLabel>
                    <Select
                      items={roleItems}
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ASSIGNABLE_ROLE_VALUES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {tRole(role)}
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
                name="branch_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("branch")}</FormLabel>
                    <Select
                      items={branchItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {branches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name}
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
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("department")}</FormLabel>
                    <Select
                      items={departmentItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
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
                name="manager_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("manager")}</FormLabel>
                    <Select
                      items={managerItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {managers.map((manager) => (
                          <SelectItem key={manager.id} value={manager.id}>
                            {manager.full_name ?? manager.email}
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
                name="employment_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("employmentType")}</FormLabel>
                    <Select
                      items={employmentTypeItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("none")}</SelectItem>
                        {EMPLOYMENT_TYPE_VALUES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {tEmploymentType(type)}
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
                name="joining_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("joiningDate")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="text-xs text-muted-foreground">{t("inviteHint")}</p>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? t("sendingInvite") : t("sendInvite")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
