import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { ExpenseCategory } from "@/lib/types/expense";

import { ExpenseCategoriesManager } from "./expense-categories-manager";

export default async function ExpenseCategoriesPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("expense_categories")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("name")
    .returns<ExpenseCategory[]>();

  const canManage = profile.role === "company_admin" || profile.role === "hr";

  return (
    <>
      <SiteHeader title="Expense Categories" />
      <div className="flex-1 p-6">
        <ExpenseCategoriesManager
          companyId={profile.company_id}
          categories={categories ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
