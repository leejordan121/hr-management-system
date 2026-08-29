import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Branch, Department } from "@/lib/types/company";
import type { EmployeeDocument } from "@/lib/types/document";
import type { Employee } from "@/lib/types/employee";
import type { LeaveBalance, LeaveRequest, LeaveType } from "@/lib/types/leave";
import type { EmployeeLoan, LoanInstallment } from "@/lib/types/loan";
import { pickCurrentStructurePerEmployee } from "@/lib/payroll/run-payroll";
import type { EmployeeSkill } from "@/lib/types/skill";
import type { Shift } from "@/lib/types/shift";

import { AppraisalsManager, type AppraisalRow } from "./appraisals-manager";
import { AssetsManager, type EmployeeAssetRow } from "./assets-manager";
import { DocumentsManager } from "./documents-manager";
import { EmployeeProfileForm } from "./employee-profile-form";
import { LeaveBalancesManager } from "./leave-balances-manager";
import { LoansManager } from "./loans-manager";
import { OnboardingManager, type OnboardingRow } from "./onboarding-manager";
import { PromotionsManager, type PromotionRow } from "./promotions-manager";
import { SkillsManager } from "./skills-manager";

export type EmployeeSkillRow = EmployeeSkill & {
  skills: { name: string; category: string } | null;
};

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations("modules.employeeDirectory.tabs");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "company_admin" && profile.role !== "hr") {
    redirect("/");
  }
  if (!profile.company_id) redirect("/");

  const supabase = await createClient();
  const currentYear = new Date().getFullYear();

  const [
    { data: employee },
    { data: branches },
    { data: departments },
    { data: people },
    { data: documents },
    { data: shifts },
    { data: leaveTypes },
    { data: leaveBalances },
    { data: leaveRequests },
    { data: appraisals },
    { data: promotions },
    { data: salaryStructures },
    { data: onboarding },
    { data: loans },
    { data: employeeSkills },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", id)
      .eq("company_id", profile.company_id)
      .single<Employee>(),
    supabase
      .from("branches")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<Branch[]>(),
    supabase
      .from("departments")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<Department[]>(),
    supabase
      .from("profiles")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("full_name")
      .returns<Employee[]>(),
    supabase
      .from("employee_documents")
      .select("*")
      .eq("employee_id", id)
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .returns<EmployeeDocument[]>(),
    supabase
      .from("shifts")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("name")
      .returns<Shift[]>(),
    supabase
      .from("leave_types")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("is_active", true)
      .order("name")
      .returns<LeaveType[]>(),
    supabase
      .from("leave_balances")
      .select("*")
      .eq("employee_id", id)
      .eq("year", currentYear)
      .returns<LeaveBalance[]>(),
    supabase
      .from("leave_requests")
      .select("*")
      .eq("employee_id", id)
      .returns<LeaveRequest[]>(),
    supabase
      .from("performance_reviews")
      .select(
        "*, reviewer:profiles!performance_reviews_reviewer_id_fkey(full_name, email), ratings:performance_review_ratings(category, rating)",
      )
      .eq("employee_id", id)
      .eq("status", "submitted")
      .order("period_end", { ascending: false })
      .returns<AppraisalRow[]>(),
    supabase
      .from("promotions")
      .select("*, approver:profiles!promotions_approved_by_fkey(full_name, email)")
      .eq("employee_id", id)
      .order("effective_date", { ascending: false })
      .returns<PromotionRow[]>(),
    supabase
      .from("salary_structures")
      .select("employee_id, basic_salary, effective_from")
      .eq("employee_id", id),
    supabase
      .from("onboardings")
      .select("id, status, checklist, completed_at")
      .eq("employee_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<OnboardingRow[]>(),
    supabase
      .from("employee_loans")
      .select("*")
      .eq("employee_id", id)
      .order("created_at", { ascending: false })
      .returns<EmployeeLoan[]>(),
    supabase
      .from("employee_skills")
      .select("*, skills(name, category)")
      .eq("employee_id", id)
      .returns<EmployeeSkillRow[]>(),
  ]);

  if (!employee) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const currentStructure = pickCurrentStructurePerEmployee(salaryStructures ?? [], today).get(id);

  const loanIds = (loans ?? []).map((l) => l.id);
  const { data: loanInstallments } =
    loanIds.length > 0
      ? await supabase
          .from("loan_installments")
          .select("*")
          .in("loan_id", loanIds)
          .order("installment_number")
          .returns<LoanInstallment[]>()
      : { data: [] as LoanInstallment[] };

  const installmentsByLoanId: Record<string, LoanInstallment[]> = {};
  for (const installment of loanInstallments ?? []) {
    (installmentsByLoanId[installment.loan_id] ??= []).push(installment);
  }

  const { data: assetAssignments } = await supabase
    .from("asset_assignments")
    .select("*, company_assets(*)")
    .eq("employee_id", id)
    .order("assigned_date", { ascending: false })
    .returns<EmployeeAssetRow[]>();

  return (
    <>
      <SiteHeader title={employee.full_name ?? employee.email} />
      <div className="flex-1 p-6">
        <div className="mx-auto max-w-3xl">
          <Tabs defaultValue="profile">
            <TabsList>
              <TabsTrigger value="profile">{t("profile")}</TabsTrigger>
              <TabsTrigger value="documents">
                {t("documents")}
                {documents && documents.length > 0 ? ` (${documents.length})` : ""}
              </TabsTrigger>
              <TabsTrigger value="leave">{t("leave")}</TabsTrigger>
              <TabsTrigger value="appraisals">{t("appraisals")}</TabsTrigger>
              <TabsTrigger value="promotions">{t("promotions")}</TabsTrigger>
              <TabsTrigger value="loans">{t("loans")}</TabsTrigger>
              <TabsTrigger value="assets">{t("assets")}</TabsTrigger>
              <TabsTrigger value="skills">{t("skills")}</TabsTrigger>
              <TabsTrigger value="onboarding">{t("onboarding")}</TabsTrigger>
            </TabsList>
            <TabsContent value="profile">
              <EmployeeProfileForm
                employee={employee}
                branches={branches ?? []}
                departments={departments ?? []}
                people={(people ?? []).filter((p) => p.id !== employee.id)}
                shifts={shifts ?? []}
                canChangeRole={profile.role === "company_admin"}
                isAdminOrHr={profile.role === "company_admin" || profile.role === "hr"}
              />
            </TabsContent>
            <TabsContent value="documents">
              <DocumentsManager employeeId={employee.id} documents={documents ?? []} />
            </TabsContent>
            <TabsContent value="leave">
              <LeaveBalancesManager
                employeeId={employee.id}
                leaveTypes={leaveTypes ?? []}
                balances={leaveBalances ?? []}
                requests={leaveRequests ?? []}
                year={currentYear}
              />
            </TabsContent>
            <TabsContent value="appraisals">
              <AppraisalsManager reviews={appraisals ?? []} />
            </TabsContent>
            <TabsContent value="promotions">
              <PromotionsManager
                employeeId={employee.id}
                currentJobTitle={employee.job_title}
                currentSalary={currentStructure?.basic_salary ?? null}
                promotions={promotions ?? []}
              />
            </TabsContent>
            <TabsContent value="loans">
              <LoansManager
                employeeId={employee.id}
                employeeName={employee.full_name ?? employee.email}
                loans={loans ?? []}
                installmentsByLoanId={installmentsByLoanId}
              />
            </TabsContent>
            <TabsContent value="assets">
              <AssetsManager assignments={assetAssignments ?? []} />
            </TabsContent>
            <TabsContent value="skills">
              <SkillsManager employeeSkills={employeeSkills ?? []} />
            </TabsContent>
            <TabsContent value="onboarding">
              <OnboardingManager onboarding={onboarding?.[0] ?? null} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </>
  );
}
