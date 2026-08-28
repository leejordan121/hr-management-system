import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { ExpenseCategory } from "@/lib/types/expense";
import type { Expense } from "@/lib/types/expense";

import { MyExpensesManager } from "./my-expenses-manager";

export default async function ExpensesPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: categories }, { data: expenses }, { data: company }] =
    await Promise.all([
      supabase
        .from("expense_categories")
        .select("*")
        .eq("company_id", profile.company_id)
        .eq("is_active", true)
        .order("name")
        .returns<ExpenseCategory[]>(),
      supabase
        .from("expenses")
        .select("*, expense_categories(name)")
        .eq("employee_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(50)
        .returns<(Expense & { expense_categories: { name: string } | null })[]>(),
      supabase
        .from("companies")
        .select("currency")
        .eq("id", profile.company_id)
        .maybeSingle(),
    ]);

  return (
    <>
      <SiteHeader title={t("/expenses")} />
      <div className="flex-1 p-6">
        <MyExpensesManager
          categories={categories ?? []}
          expenses={expenses ?? []}
          currency={company?.currency ?? "USD"}
        />
      </div>
    </>
  );
}
