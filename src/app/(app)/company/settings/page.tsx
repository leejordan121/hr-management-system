import { redirect } from "next/navigation";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  Activity,
  AlarmClock,
  Bell,
  Boxes,
  Briefcase,
  Building,
  Building2,
  Calendar as CalendarIcon,
  CalendarClock,
  Clock,
  Coins,
  FileText,
  GraduationCap,
  HandCoins,
  HeartPulse,
  Library,
  Network,
  Receipt,
  ScrollText,
  CreditCard,
  ShieldCheck,
  Wallet,
  Workflow,
} from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";

type SettingsLink = { title: string; description: string; href: string; icon: LucideIcon };

function SettingsSection({ title, links }: { title: string; links: SettingsLink[] }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-medium text-muted-foreground">{title}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <link.icon className="size-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{link.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{link.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default async function CompanySettingsPage() {
  const t = await getTranslations("pageTitles");
  const th = await getTranslations("modules.company.settingsHub");
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  const COMPANY_SETTINGS: SettingsLink[] = [
    { title: th("companyProfileTitle"), description: th("companyProfileDescription"), href: "/company/profile", icon: Building2 },
    { title: th("branchesTitle"), description: th("branchesDescription"), href: "/company/branches", icon: Building },
    { title: th("departmentsTitle"), description: th("departmentsDescription"), href: "/company/departments", icon: Network },
  ];

  const HR_SETTINGS: SettingsLink[] = [
    { title: th("shiftsTitle"), description: th("shiftsDescription"), href: "/company/shifts", icon: Clock },
    { title: th("attendancePolicyTitle"), description: th("attendancePolicyDescription"), href: "/company/attendance-policy", icon: AlarmClock },
    { title: th("leaveTypesTitle"), description: th("leaveTypesDescription"), href: "/company/leave-types", icon: CalendarIcon },
    { title: th("expenseCategoriesTitle"), description: th("expenseCategoriesDescription"), href: "/company/expense-categories", icon: Receipt },
    { title: th("companyPoliciesTitle"), description: th("companyPoliciesDescription"), href: "/company/policies", icon: ScrollText },
    { title: th("documentLibraryTitle"), description: th("documentLibraryDescription"), href: "/company/document-library", icon: Library },
    { title: th("companyPropertyTitle"), description: th("companyPropertyDescription"), href: "/company/property", icon: Boxes },
    { title: th("skillsCertificationsTitle"), description: th("skillsCertificationsDescription"), href: "/company/skills-certifications", icon: GraduationCap },
    { title: th("employeeTrainingTitle"), description: th("employeeTrainingDescription"), href: "/company/training", icon: Briefcase },
    { title: th("companyBenefitsTitle"), description: th("companyBenefitsDescription"), href: "/company/benefits", icon: HeartPulse },
  ];

  const PAYROLL_SETTINGS: SettingsLink[] = [
    { title: th("salaryComponentsTitle"), description: th("salaryComponentsDescription"), href: "/company/salary-components", icon: Coins },
    { title: th("salaryStructuresTitle"), description: th("salaryStructuresDescription"), href: "/payroll/salary-structures", icon: Wallet },
    { title: th("payRunsTitle"), description: th("payRunsDescription"), href: "/payroll/runs", icon: FileText },
    { title: th("loansAdvancesTitle"), description: th("loansAdvancesDescription"), href: "/payroll/loans", icon: HandCoins },
    { title: th("payrollSettingsTitle"), description: th("payrollSettingsDescription"), href: "/company/payroll-settings", icon: CalendarClock },
  ];

  const NOTIFICATION_SETTINGS: SettingsLink[] = [
    { title: th("notificationPreferencesTitle"), description: th("notificationPreferencesDescription"), href: "/notifications", icon: Bell },
  ];

  const SECURITY_SETTINGS: SettingsLink[] = [
    { title: th("rolesPermissionsTitle"), description: th("rolesPermissionsDescription"), href: "/company/roles-permissions", icon: ShieldCheck },
    { title: th("approvalChainsTitle"), description: th("approvalChainsDescription"), href: "/company/approval-chains", icon: Workflow },
    { title: th("auditLogsTitle"), description: th("auditLogsDescription"), href: "/company/audit-logs", icon: Activity },
  ];

  const BILLING_SETTINGS: SettingsLink[] = [
    { title: th("billingTitle"), description: th("billingDescription"), href: "/billing", icon: CreditCard },
  ];

  return (
    <>
      <SiteHeader title={t("/company/settings")} />
      <div className="flex-1 space-y-8 p-6">
        <SettingsSection title={th("companySection")} links={COMPANY_SETTINGS} />
        <SettingsSection title={th("hrSection")} links={HR_SETTINGS} />
        <SettingsSection title={th("payrollSection")} links={PAYROLL_SETTINGS} />
        <SettingsSection title={th("notificationsSection")} links={NOTIFICATION_SETTINGS} />
        <SettingsSection title={th("securitySection")} links={SECURITY_SETTINGS} />
        <SettingsSection title={th("billingSection")} links={BILLING_SETTINGS} />
      </div>
    </>
  );
}
