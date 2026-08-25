import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About — HR Solutions",
  description: "Why we built HR Solutions.",
};

export default function AboutPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-fuchsia-500/25 blur-[100px]" />
        <div className="relative mx-auto max-w-3xl px-6 py-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-balance text-white">
            HR software shouldn&apos;t make you choose between simple and complete
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-2xl space-y-6 px-6 py-16 text-muted-foreground">
        <p>
          Most companies end up running HR across a pile of disconnected tools --
          a spreadsheet for headcount, a separate app for leave, another for payroll,
          sticky notes for everything in between. Each tool is fine on its own. Together,
          they mean nobody has one place to actually see what&apos;s happening across the company.
        </p>
        <p>
          HR Solutions is built on a simple idea: every part of running people
          operations -- employees, attendance, leave, payroll, recruiting, performance,
          approvals -- should live in one system, with one consistent set of permissions,
          and one place to look for the answer to any question about your team.
        </p>
        <p>
          We built it multi-tenant from day one, so every company&apos;s data is
          properly isolated -- not as an afterthought, but as the foundation. And we
          built the permission model to be genuinely role-aware, so a manager sees
          what a manager needs, HR sees what HR needs, and an employee sees exactly
          their own information -- nothing more, nothing less.
        </p>
        <p>
          That&apos;s the whole philosophy: one platform, properly isolated, with
          the right access for the right person -- so your HR team can spend less
          time reconciling tools and more time on the people they&apos;re there for.
        </p>
      </div>

      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600">
        <div className="relative mx-auto max-w-4xl px-6 py-16 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-white">See it for yourself</h2>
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
