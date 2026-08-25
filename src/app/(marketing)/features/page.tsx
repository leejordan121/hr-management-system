import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { accentAt } from "@/components/marketing/palette";


export const metadata: Metadata = {
  title: "Features — HR Solutions",
  description: "Everything HR Solutions can do, organized by category.",
};

type Feature = { title: string; description: string };
type Category = { title: string; features: Feature[] };

const CATEGORIES: Category[] = [
  {
    title: "Core HR",
    features: [
      { title: "Employee directory & profiles", description: "Personal, employment, and emergency-contact details in one searchable directory." },
      { title: "Company directory", description: "Every employee can look up a colleague's title, department, manager, and contact details." },
      { title: "Onboarding", description: "Checklists that track a new hire from offer to their first day." },
      { title: "Offboarding", description: "Resignations, terminations, and retirements -- exit clearance, tracked start to finish." },
      { title: "Employee documents", description: "Contracts, IDs, and certificates, with expiry alerts before they lapse." },
      { title: "Document library", description: "A company-wide catalog of legal, HR, and finance documents, with visibility control." },
    ],
  },
  {
    title: "Time & Attendance",
    features: [
      { title: "Attendance", description: "Check-in/check-out, breaks, and a real-time status for every employee." },
      { title: "Shifts", description: "Configurable shift schedules with grace periods, assigned by employee or department." },
      { title: "Time tracking", description: "Task-based time entries for hourly or project-billed work, with an approval step." },
      { title: "Leave management", description: "Custom leave types, live balances, and a request flow that routes to the right approver." },
      { title: "Holidays", description: "Company, branch, and department holiday calendars." },
      { title: "Company calendar", description: "Holidays, leave, birthdays, and events, all in one place." },
    ],
  },
  {
    title: "Payroll & Finance",
    features: [
      { title: "Salary structures", description: "Per-employee basic salary and configurable earning/deduction components." },
      { title: "Pay runs & payslips", description: "Process payroll company-wide; a finalized run is locked for everyone -- no accidental edits." },
      { title: "Loans & advances", description: "Employee loans with automatic monthly repayment deductions." },
      { title: "Expenses", description: "Employees file claims by category; managers and finance approve or reject." },
      { title: "Employee benefits", description: "Benefit plans employees enroll in, with a claims workflow." },
    ],
  },
  {
    title: "Growth & Performance",
    features: [
      { title: "Goals", description: "Managers assign goals; employees track progress against them." },
      { title: "Performance reviews", description: "Structured review cycles with category ratings and two-way comments." },
      { title: "Promotions & salary history", description: "A full record of every title and salary change, with the reason and who approved it." },
      { title: "Training", description: "A course catalog with enrollment, completion tracking, and certificates." },
      { title: "Skills & certifications", description: "Employee-maintained skill profiles HR can search for staffing and promotion decisions." },
    ],
  },
  {
    title: "Recruiting",
    features: [
      { title: "Job positions", description: "Open roles with salary range, department, and hiring manager." },
      { title: "Candidate pipeline", description: "Applied through hired, with interview notes at every stage." },
      { title: "Employee referrals", description: "Employees refer candidates directly into the pipeline." },
    ],
  },
  {
    title: "Collaboration",
    features: [
      { title: "Tasks", description: "Assign and track work between managers and their teams." },
      { title: "Projects", description: "Group tasks and logged hours under a project for a rollup view." },
      { title: "Announcements", description: "Company-wide or targeted by branch, department, or individual." },
      { title: "Company policies", description: "Publish policies and track who's acknowledged them." },
      { title: "Helpdesk", description: "Employees raise HR tickets; HR triages and responds in one queue." },
      { title: "Employee requests", description: "Letters, certificates, and other HR asks, handled as a single request queue." },
    ],
  },
  {
    title: "Admin & Security",
    features: [
      { title: "Roles & permissions", description: "A clear, auditable picture of what every role can and can't do." },
      { title: "Approval chains", description: "Configure who approves what, per request type, per company." },
      { title: "Audit logs", description: "Every sensitive change, tamper-evident and searchable." },
      { title: "Reports & analytics", description: "Employee, attendance, leave, payroll, and recruiting reports in one place." },
      { title: "Company & employee assets", description: "Track laptops, equipment, and company property from assignment to return." },
      { title: "Settings hub", description: "Every company, HR, payroll, and notification setting, one click away." },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950">
        <div className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-violet-500/25 blur-[100px]" />
        <div className="relative mx-auto max-w-4xl px-6 py-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance text-white">
            Everything HR Solutions can do
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-violet-100/80">
            One platform, isolated per company, with a role for everyone from the
            company admin down to the newest hire.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-6 py-16">
        {CATEGORIES.map((category, categoryIndex) => {
          const accent = accentAt(categoryIndex);
          return (
            <section key={category.title}>
              <div className="flex items-center gap-3">
                <span className={`size-2.5 rounded-full ${accent.gradient}`} />
                <h2 className="text-xl font-semibold tracking-tight">{category.title}</h2>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {category.features.map((feature) => (
                  <div
                    key={feature.title}
                    className={`rounded-xl border border-t-2 bg-card p-4 shadow-sm transition-shadow hover:shadow-md ${accent.border.replace("border-l-", "border-t-")}`}
                  >
                    <h3 className="text-sm font-medium text-foreground">{feature.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{feature.description}</p>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600">
        <div className="relative mx-auto max-w-4xl px-6 py-16 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-white">See it running with your own data</h2>
          <div className="mt-6">
            <Button
              size="lg"
              className="h-11 bg-white px-6 text-base text-indigo-950 shadow-lg shadow-black/20 hover:bg-white/90"
              nativeButton={false}
              render={<Link href="/signup" />}
            >
              Get Started free
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
