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
import Image from "next/image";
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

const STEPS = [
  {
    number: "1",
    title: "Create your workspace",
    description: "Enter your company name and you're the first admin -- no setup call required.",
  },
  {
    number: "2",
    title: "Invite your team",
    description: "Add employees, set up departments and shifts, and assign roles.",
  },
  {
    number: "3",
    title: "Run HR from one place",
    description: "Attendance, leave, payroll, recruiting, performance -- all in the same system, from day one.",
  },
];

const FAQS = [
  {
    question: "Is my company's data isolated from other companies?",
    answer:
      "Yes. Every company's data is isolated at the database level with row-level security -- not just filtered in the app. See the Security page for details.",
  },
  {
    question: "Do I need a credit card to try it?",
    answer: "No. Create your workspace for free and start using it immediately.",
  },
  {
    question: "Can I control what my managers and employees can see?",
    answer:
      "Yes. Five roles -- Super Admin, Company Admin, HR, Manager, Employee -- each have a clearly defined set of permissions enforced by the system itself, not just hidden menus.",
  },
  {
    question: "Can I change plans as my team grows?",
    answer: "Yes, plans are based on employee count -- see the Pricing page for the current tiers.",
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
        <div className="relative mx-auto max-w-4xl px-6 pt-24 text-center sm:pt-32">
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

        <div className="relative mx-auto mt-16 max-w-5xl px-6 pb-16">
          <div className="overflow-hidden rounded-xl border shadow-2xl">
            <Image
              src="/marketing/dashboard.png"
              alt="The HR Solutions dashboard, showing workforce stats and today's attendance"
              width={1440}
              height={800}
              className="w-full"
              priority
            />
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
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">
                Reports that are always current
              </h2>
              <p className="mt-4 text-muted-foreground">
                Headcount, turnover, attendance, leave usage, payroll costs, and recruiting
                pipeline -- one dashboard your leadership team can actually check without
                asking HR to pull a spreadsheet.
              </p>
            </div>
            <div className="overflow-hidden rounded-xl border shadow-lg">
              <Image
                src="/marketing/reports.png"
                alt="The Reports & Analytics page, showing employee status and department headcount"
                width={1440}
                height={800}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight">Up and running in three steps</h2>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.number} className="text-center">
              <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {step.number}
              </div>
              <h3 className="mt-4 text-sm font-medium text-foreground">{step.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-3xl px-6 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Frequently asked questions</h2>
          <div className="mt-10 space-y-8">
            {FAQS.map((faq) => (
              <div key={faq.question}>
                <h3 className="text-sm font-medium text-foreground">{faq.question}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t">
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
