import {
  BarChart3,
  Banknote,
  CalendarClock,
  CalendarDays,
  ShieldCheck,
  UserRound,
  Users2,
  Workflow,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

const HIGHLIGHTS = [
  {
    icon: UserRound,
    title: "Employee records, done right",
    description: "Full profiles, documents, org structure, and a searchable directory -- one source of truth per employee.",
  },
  {
    icon: CalendarClock,
    title: "Attendance & shifts",
    description: "Check in/out, shift schedules, and team attendance views your managers actually use.",
  },
  {
    icon: CalendarDays,
    title: "Leave, without the spreadsheet",
    description: "Configurable leave types, real-time balances, and an approval chain that routes itself.",
  },
  {
    icon: Banknote,
    title: "Payroll you can trust",
    description: "Salary structures, pay runs, payslips, loans -- locked down once finalized, auditable end to end.",
  },
  {
    icon: Users2,
    title: "Recruiting to onboarding",
    description: "Job postings, a candidate pipeline, and onboarding checklists that connect hire to day one.",
  },
  {
    icon: Workflow,
    title: "Approvals that fit your org",
    description: "Configurable approval chains for leave, expenses, and more -- not a one-size-fits-all workflow.",
  },
  {
    icon: BarChart3,
    title: "Reports & analytics",
    description: "Headcount, attendance, leave, payroll, and recruiting -- one dashboard, always current.",
  },
  {
    icon: ShieldCheck,
    title: "Built for multi-company, multi-role",
    description: "Every company's data is fully isolated. Every role -- admin, HR, manager, employee -- sees exactly what it should.",
  },
];

export default function MarketingHomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="relative mx-auto max-w-4xl px-6 py-24 text-center sm:py-32">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            One platform for everything HR touches.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground text-balance">
            Employees, attendance, leave, payroll, recruiting, performance, and more --
            built for companies that have outgrown spreadsheets and scattered tools.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" className="h-11 px-6 text-base" nativeButton={false} render={<Link href="/signup" />}>
              Get Started free
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-11 px-6 text-base"
              nativeButton={false}
              render={<Link href="/features" />}
            >
              Explore features
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight">Everything your HR team needs</h2>
          <p className="mt-3 text-muted-foreground">
            A handful of the tools inside -- see the full list on the Features page.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item) => (
            <div key={item.title} className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="size-4.5" />
              </div>
              <h3 className="mt-4 text-sm font-medium text-foreground">{item.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-4xl px-6 py-20 text-center">
          <h2 className="text-3xl font-semibold tracking-tight">Ready to see it in action?</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Create your workspace in under a minute -- no credit card required to get started.
          </p>
          <div className="mt-8">
            <Button size="lg" className="h-11 px-6 text-base" nativeButton={false} render={<Link href="/signup" />}>
              Get Started free
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
