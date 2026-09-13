import type { Metadata } from "next";
import { Check } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Pricing — HR Solutions",
  description: "Simple, per-company pricing that grows with your team.",
};

type Plan = {
  name: string;
  price: string;
  cadence: string;
  description: string;
  employeeLimit: string;
  support: string;
  cta: { label: string; href: string };
  highlighted?: boolean;
};

// Every plan includes the entire platform -- nothing is locked behind a
// higher tier. Plans differ only by how many employees they cover and the
// level of support that comes with that, not by feature access.
const ALL_FEATURES = [
  "Employee directory & profiles",
  "Attendance, leave & shift management",
  "Payroll, payslips & loans",
  "Recruiting & onboarding",
  "Goals & performance reviews",
  "Approval chains & audit logs",
  "Reports & analytics",
  "Training & skills tracking",
  "Employee benefits & claims",
  "Company documents, policies & assets",
  "Announcements & company calendar",
];

const PLANS: Plan[] = [
  {
    name: "Starter",
    price: "$34",
    cadence: "/month",
    description: "For small teams getting off spreadsheets.",
    employeeLimit: "Up to 20 employees",
    support: "Email support",
    cta: { label: "Get Started free", href: "/signup?plan=starter" },
  },
  {
    name: "Business",
    price: "$104",
    cadence: "/month",
    description: "For growing companies scaling up their team.",
    employeeLimit: "Up to 100 employees",
    support: "Priority support",
    cta: { label: "Get Started free", href: "/signup?plan=business" },
    highlighted: true,
  },
  {
    name: "Professional",
    price: "$279",
    cadence: "/month",
    description: "For established HR teams running at scale.",
    employeeLimit: "Up to 500 employees",
    support: "Priority support + dedicated onboarding",
    cta: { label: "Get Started free", href: "/signup?plan=professional" },
  },
  {
    name: "Enterprise",
    price: "Custom",
    cadence: "",
    description: "For large or multi-brand organizations with specific needs.",
    employeeLimit: "500+ employees, unlimited companies",
    support: "Dedicated account manager, custom contracts & SLA",
    cta: { label: "Talk to sales", href: "mailto:sales@hrsolutions.example.com" },
  },
];

export default function PricingPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950">
        <div className="pointer-events-none absolute -top-24 right-0 size-96 rounded-full bg-fuchsia-500/25 blur-[100px]" />
        <div className="relative mx-auto max-w-4xl px-6 py-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance text-white">
            Simple pricing that grows with your team
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-violet-100/80">
            Every plan includes the entire platform -- every module, unlocked, from
            day one. Pricing scales with your headcount, not your feature list.
            Upgrade as you grow -- no long-term contracts.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={
                plan.highlighted
                  ? "relative flex flex-col rounded-2xl border-2 border-transparent bg-card p-6 shadow-xl shadow-violet-500/20 [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(135deg,var(--color-indigo-500),var(--color-violet-500),var(--color-fuchsia-500))_border-box]"
                  : "flex flex-col rounded-2xl border bg-card p-6 shadow-sm"
              }
            >
              {plan.highlighted && (
                <span className="mb-3 w-fit rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-2.5 py-1 text-xs font-medium text-white shadow-sm">
                  Most popular
                </span>
              )}
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-semibold tracking-tight">{plan.price}</span>
                {plan.cadence && <span className="text-sm text-muted-foreground">{plan.cadence}</span>}
              </div>
              <p className="mt-1 text-xs font-medium text-muted-foreground">{plan.employeeLimit}</p>

              <p className="mt-6 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Every feature included
              </p>
              <ul className="mt-3 flex-1 space-y-2.5">
                {ALL_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600">
                      <Check className="size-2.5 text-white" strokeWidth={3} />
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
                <li className="flex items-start gap-2 border-t pt-2.5 text-sm font-medium">
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600">
                    <Check className="size-2.5 text-white" strokeWidth={3} />
                  </span>
                  <span>{plan.support}</span>
                </li>
              </ul>

              <Button
                className={
                  plan.highlighted
                    ? "mt-6 w-full bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-md shadow-violet-500/25 hover:from-indigo-500 hover:to-fuchsia-500"
                    : "mt-6 w-full"
                }
                variant={plan.highlighted ? "default" : "outline"}
                nativeButton={false}
                render={<Link href={plan.cta.href} />}
              >
                {plan.cta.label}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
