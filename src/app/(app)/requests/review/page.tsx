import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeRequest } from "@/lib/types/employee-request";

import { RequestsReviewManager } from "./requests-review-manager";

export type ReviewRequestRow = EmployeeRequest & {
  employee: { full_name: string | null; email: string } | null;
};

export default async function RequestsReviewPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") redirect("/");
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const { data: requests } = await supabase
    .from("employee_requests")
    .select("*, employee:profiles!employee_requests_employee_id_fkey(full_name, email)")
    .eq("company_id", profile.company_id)
    .order("status", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<ReviewRequestRow[]>();

  return (
    <>
      <SiteHeader title="Employee Requests Review" />
      <div className="flex-1 p-6">
        <RequestsReviewManager requests={requests ?? []} />
      </div>
    </>
  );
}
