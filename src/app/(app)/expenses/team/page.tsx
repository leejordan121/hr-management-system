import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Expense } from "@/lib/types/expense";

import { TeamExpensesManager } from "./team-expenses-manager";

type TeamExpenseRow = Expense & {
  expense_categories: { name: string } | null;
  profiles: { full_name: string | null; email: string; employee_number: string | null } | null;
};

export default async function TeamExpensesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (
    profile.role !== "company_admin" &&
    profile.role !== "hr" &&
    profile.role !== "manager"
  ) {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const canMarkPaid = profile.role === "company_admin" || profile.role === "hr";

  const supabase = await createClient();
  // RLS narrows this to the caller's own reports for a manager, and to the
  // whole company for admin/HR -- same pattern as Team Leave.
  const { data: expenses } = await supabase
    .from("expenses")
    .select(
      "*, expense_categories(name), profiles!expenses_employee_id_fkey(full_name, email, employee_number)",
    )
    .eq("company_id", profile.company_id)
    .neq("status", "draft")
    .order("status", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<TeamExpenseRow[]>();

  const { data: company } = await supabase
    .from("companies")
    .select("currency")
    .eq("id", profile.company_id)
    .maybeSingle();

  return (
    <>
      <SiteHeader title={t("/expenses/team")} />
      <div className="flex-1 p-6">
        <TeamExpensesManager
          expenses={expenses ?? []}
          currency={company?.currency ?? "USD"}
          canMarkPaid={canMarkPaid}
        />
      </div>
    </>
  );
}
