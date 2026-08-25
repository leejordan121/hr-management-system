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
  features: string[];
  cta: { label: string; href: string };
  highlighted?: boolean;
};

const PLANS: Plan[] = [
  {
    name: "Starter",
    price: "$49",
    cadence: "/month",
    description: "For small teams getting off spreadsheets.",
    employeeLimit: "Up to 20 employees",
    features: [
      "Employee directory & profiles",
      "Attendance & leave management",
      "Company documents & policies",
      "Announcements & company calendar",
      "Email support",
    ],
    cta: { label: "Get Started free", href: "/signup" },
  },
  {
    name: "Business",
    price: "$149",
    cadence: "/month",
    description: "For growing companies that need payroll and recruiting.",
    employeeLimit: "Up to 100 employees",
    features: [
      "Everything in Starter",
      "Payroll, payslips & loans",
      "Recruiting & onboarding",
      "Goals & performance reviews",
      "Approval chains & audit logs",
      "Priority support",
    ],
    cta: { label: "Get Started free", href: "/signup" },
    highlighted: true,
  },
  {
    name: "Professional",
    price: "$399",
    cadence: "/month",
    description: "For established HR teams that need the full picture.",
    employeeLimit: "Up to 500 employees",
    features: [
      "Everything in Business",
      "Reports & analytics",
      "Training & skills tracking",
      "Employee benefits & claims",
      "Company assets & property",
      "Dedicated onboarding support",
    ],
    cta: { label: "Get Started free", href: "/signup" },
  },
  {
    name: "Enterprise",
    price: "Custom",
    cadence: "",
    description: "For large or multi-brand organizations with specific needs.",
    employeeLimit: "500+ employees, unlimited companies",
    features: [
      "Everything in Professional",
      "Multiple companies, one account",
      "Custom onboarding & migration",
      "SLA-backed support",
    ],
    cta: { label: "Talk to sales", href: "mailto:sales@hrsolutions.example.com" },
  },
];

export default function PricingPage() {
  return (
    <>
      <section className="border-b bg-muted/30">
        <div className="mx-auto max-w-4xl px-6 py-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance">
            Simple pricing that grows with your team
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
            Every plan includes a full-featured workspace, isolated to your company.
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
                  ? "flex flex-col rounded-2xl border-2 border-primary bg-card p-6 shadow-md"
                  : "flex flex-col rounded-2xl border bg-card p-6 shadow-sm"
              }
            >
              {plan.highlighted && (
                <span className="mb-3 w-fit rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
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

              <ul className="mt-6 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Button
                className="mt-6 w-full"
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
