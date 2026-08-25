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
import { InteractivePreview } from "@/components/marketing/interactive-preview";
import { accentAt, iconClasses } from "@/components/marketing/palette";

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
    gradient: "from-indigo-500 to-blue-600",
  },
  {
    number: "2",
    title: "Invite your team",
    description: "Add employees, set up departments and shifts, and assign roles.",
    gradient: "from-violet-500 to-purple-600",
  },
  {
    number: "3",
    title: "Run HR from one place",
    description: "Attendance, leave, payroll, recruiting, performance -- all in the same system, from day one.",
    gradient: "from-fuchsia-500 to-pink-600",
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
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950">
        <div className="pointer-events-none absolute -top-40 -left-32 size-[32rem] rounded-full bg-indigo-500/30 blur-[100px]" />
        <div className="pointer-events-none absolute top-10 -right-32 size-[28rem] rounded-full bg-fuchsia-500/25 blur-[100px]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:28px_28px]" />

        <div className="relative mx-auto max-w-4xl px-6 pt-24 text-center sm:pt-32">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-violet-100 backdrop-blur">
            Now with self-serve workspaces
          </span>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance text-white sm:text-6xl">
            One platform for everything{" "}
            <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">
              HR
            </span>{" "}
            touches.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-balance text-violet-100/80">
            Employees, attendance, leave, payroll, recruiting, performance, and more --
            built for companies that have outgrown spreadsheets and scattered tools.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Button
              size="lg"
              className="h-11 bg-white px-6 text-base text-indigo-950 shadow-lg shadow-black/20 hover:bg-white/90"
              nativeButton={false}
              render={<Link href="/signup" />}
            >
              Get Started free
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-11 border-white/25 bg-white/5 px-6 text-base text-white backdrop-blur hover:bg-white/15 hover:text-white"
              nativeButton={false}
              render={<Link href="/features" />}
            >
              Explore features
            </Button>
          </div>
        </div>

        <div className="relative mx-auto mt-16 max-w-5xl px-6 pb-24">
          <div className="overflow-hidden rounded-xl border border-white/10 shadow-2xl shadow-black/40 ring-1 ring-white/10">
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
          <h2 className="text-3xl font-semibold tracking-tight">See it for yourself</h2>
          <p className="mt-3 text-muted-foreground">
            This is a live preview with sample data -- your real workspace works exactly like
            this, for your own team.
          </p>
        </div>
        <div className="mt-10">
          <InteractivePreview />
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight">Everything your HR team needs</h2>
            <p className="mt-3 text-muted-foreground">
              A handful of the tools inside -- see the full list on the Features page.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HIGHLIGHTS.map((item, index) => {
              return (
                <div
                  key={item.title}
                  className="group rounded-xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <div className={`flex size-10 items-center justify-center rounded-lg shadow-sm ${iconClasses(index)}`}>
                    <item.icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-medium text-foreground">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t bg-gradient-to-b from-indigo-50 to-transparent dark:from-indigo-950/20">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-500/10 to-violet-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300">
                Reports &amp; Analytics
              </span>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">
                Reports that are always current
              </h2>
              <p className="mt-4 text-muted-foreground">
                Headcount, turnover, attendance, leave usage, payroll costs, and recruiting
                pipeline -- one dashboard your leadership team can actually check without
                asking HR to pull a spreadsheet.
              </p>
            </div>
            <div className="overflow-hidden rounded-xl border shadow-xl shadow-indigo-500/10">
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
              <div
                className={`mx-auto flex size-11 items-center justify-center rounded-full bg-gradient-to-br text-sm font-semibold text-white shadow-md ${step.gradient}`}
              >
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
          <div className="mt-10 space-y-4">
            {FAQS.map((faq, index) => {
              const accent = accentAt(index);
              return (
                <div key={faq.question} className={`rounded-lg border-l-4 bg-card p-4 shadow-sm ${accent.border}`}>
                  <h3 className="text-sm font-medium text-foreground">{faq.question}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{faq.answer}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600">
        <div className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:28px_28px]" />
        <div className="relative mx-auto max-w-4xl px-6 py-20 text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-white">Ready to see it in action?</h2>
          <p className="mx-auto mt-3 max-w-xl text-violet-100/90">
            Create your workspace in under a minute -- no credit card required to get started.
          </p>
          <div className="mt-8">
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
