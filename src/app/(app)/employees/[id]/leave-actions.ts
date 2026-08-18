"use server";

import { revalidatePath } from "next/cache";

import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";
import { createClient } from "@/lib/supabase/server";
import { leaveBalanceSchema } from "@/lib/validations/leave";

export type ActionResult = { error: string } | { success: true };

export async function upsertLeaveBalance(
  employeeId: string,
  leaveTypeId: string,
  year: number,
  input: unknown,
): Promise<ActionResult> {
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) return { error: check.error };

  const parsed = leaveBalanceSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("leave_balances").upsert(
    {
      company_id: check.companyId,
      employee_id: employeeId,
      leave_type_id: leaveTypeId,
      year,
      allocated_days: parsed.data.allocated_days,
    },
    { onConflict: "employee_id,leave_type_id,year" },
  );

  if (error) return { error: error.message };

  revalidatePath(`/employees/${employeeId}`);
  return { success: true };
}
