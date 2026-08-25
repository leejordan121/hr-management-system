import type { Metadata } from "next";
import { Building2, Fingerprint, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { iconClasses } from "@/components/marketing/palette";

export const metadata: Metadata = {
  title: "Security — HR Solutions",
  description: "How HR Solutions isolates and protects your company's data.",
};

const PILLARS = [
  {
    icon: Building2,
    title: "Every company is isolated",
    description:
      "Your data lives in the same database as every other company on the platform, but row-level security policies enforce the boundary on every single query -- not just in application code. There is no code path that can accidentally show one company's data to another.",
  },
  {
    icon: Fingerprint,
    title: "Role-based access, enforced at the database",
    description:
      "Super Admin, Company Admin, HR, Manager, and Employee each have a precisely defined set of permissions -- what they can view, create, edit, delete, or approve -- enforced by the database itself, not just hidden in the UI. See the full breakdown on our Roles & Permissions page inside the app.",
  },
  {
    icon: Lock,
    title: "Sensitive actions are locked once they matter",
    description:
      "A finalized payroll run can't be edited by anyone, including a super admin. A submitted performance review is locked except for the employee's own comment. Closed offboarding and onboarding cases are terminal. Some things shouldn't be editable after the fact -- so they aren't.",
  },
  {
    icon: ShieldCheck,
    title: "Every sensitive change is logged",
    description:
      "Salary changes, permission changes, document access, deletions -- every sensitive write is recorded in an append-only audit log that not even a super admin can edit or delete. Company admins and HR can review their own company's history at any time.",
  },
];

export default function SecurityPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950">
        <div className="pointer-events-none absolute -top-24 left-1/2 size-96 -translate-x-1/2 rounded-full bg-indigo-500/25 blur-[100px]" />
        <div className="relative mx-auto max-w-4xl px-6 py-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance text-white">
            Built around data isolation, not bolted on after
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-violet-100/80">
            HR data is sensitive by nature. Here&apos;s exactly how we protect it --
            no vague promises, just how the system actually works.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-6 py-16">
        <div className="space-y-10">
          {PILLARS.map((pillar, index) => (
            <div key={pillar.title} className="flex gap-5">
              <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl shadow-sm ${iconClasses(index)}`}>
                <pillar.icon className="size-5" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-foreground">{pillar.title}</h2>
                <p className="mt-1.5 text-muted-foreground">{pillar.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600">
        <div className="relative mx-auto max-w-4xl px-6 py-16 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-white">Have specific security questions?</h2>
          <p className="mt-3 text-violet-100/90">We&apos;re happy to walk through the details.</p>
          <div className="mt-6">
            <Button
              size="lg"
              className="h-11 bg-white px-6 text-base text-indigo-950 shadow-lg shadow-black/20 hover:bg-white/90"
              nativeButton={false}
              render={<Link href="/contact" />}
            >
              Talk to us
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
