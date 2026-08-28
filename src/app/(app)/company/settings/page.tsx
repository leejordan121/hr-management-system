import { redirect } from "next/navigation";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  Activity,
  Bell,
  Boxes,
  Briefcase,
  Building,
  Building2,
  Calendar as CalendarIcon,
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
  ShieldCheck,
  Wallet,
  Workflow,
} from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { requireCompanyAdminOrHr } from "@/lib/auth/require-company-admin-or-hr";

type SettingsLink = { title: string; description: string; href: string; icon: LucideIcon };

const COMPANY_SETTINGS: SettingsLink[] = [
  { title: "Company Profile", description: "Name, logo, currency, timezone, fiscal year", href: "/company/profile", icon: Building2 },
  { title: "Branches", description: "Offices, working hours, holiday calendars", href: "/company/branches", icon: Building },
  { title: "Departments", description: "Org structure, department heads", href: "/company/departments", icon: Network },
];

const HR_SETTINGS: SettingsLink[] = [
  { title: "Shifts", description: "Working hours, breaks, grace period", href: "/company/shifts", icon: Clock },
  { title: "Leave Types", description: "Annual, sick, unpaid, and custom leave types", href: "/company/leave-types", icon: CalendarIcon },
  { title: "Expense Categories", description: "Categories employees can file expenses under", href: "/company/expense-categories", icon: Receipt },
  { title: "Company Policies", description: "Publish and version company policies", href: "/company/policies", icon: ScrollText },
  { title: "Document Library", description: "Company-wide document catalog", href: "/company/document-library", icon: Library },
  { title: "Company Property", description: "Office equipment, vehicles, software licenses", href: "/company/property", icon: Boxes },
  { title: "Skills & Certifications", description: "Company skill catalog", href: "/company/skills-certifications", icon: GraduationCap },
  { title: "Employee Training", description: "Training course catalog", href: "/company/training", icon: Briefcase },
  { title: "Company Benefits", description: "Benefit plans employees can enroll in", href: "/company/benefits", icon: HeartPulse },
];

const PAYROLL_SETTINGS: SettingsLink[] = [
  { title: "Salary Components", description: "Earnings and deductions used in salary structures", href: "/company/salary-components", icon: Coins },
  { title: "Salary Structures", description: "Per-employee basic salary and effective dates", href: "/payroll/salary-structures", icon: Wallet },
  { title: "Pay Runs", description: "Process and finalize payroll", href: "/payroll/runs", icon: FileText },
  { title: "Loans & Advances", description: "Employee loans and repayment schedules", href: "/payroll/loans", icon: HandCoins },
];

const NOTIFICATION_SETTINGS: SettingsLink[] = [
  { title: "Notification Preferences", description: "Personal -- choose which notification categories you see (Preferences button)", href: "/notifications", icon: Bell },
];

const SECURITY_SETTINGS: SettingsLink[] = [
  { title: "Roles & Permissions", description: "What each role can actually do", href: "/company/roles-permissions", icon: ShieldCheck },
  { title: "Approval Chains", description: "Configure approval steps for leave, expenses, and more", href: "/company/approval-chains", icon: Workflow },
  { title: "Audit Logs", description: "Who changed what, and when", href: "/company/audit-logs", icon: Activity },
];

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
  const check = await requireCompanyAdminOrHr();
  if (!check.ok) redirect("/");

  return (
    <>
      <SiteHeader title={t("/company/settings")} />
      <div className="flex-1 space-y-8 p-6">
        <SettingsSection title="Company" links={COMPANY_SETTINGS} />
        <SettingsSection title="HR" links={HR_SETTINGS} />
        <SettingsSection title="Payroll" links={PAYROLL_SETTINGS} />
        <SettingsSection title="Notifications" links={NOTIFICATION_SETTINGS} />
        <SettingsSection title="Security & Access" links={SECURITY_SETTINGS} />
      </div>
    </>
  );
}
