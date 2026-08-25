"use client";

import { BarChart3, CalendarDays, ShieldCheck, Target, Users2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { iconClasses } from "@/components/marketing/palette";

const PREVIEWS = [
  {
    title: "Dashboard",
    description: "Everything that needs your attention today",
    icon: BarChart3,
    image: "/marketing/dashboard.png",
    alt: "The HR Solutions dashboard, showing workforce stats and today's attendance",
  },
  {
    title: "Reports & Analytics",
    description: "Headcount, attendance, leave, payroll -- always current",
    icon: BarChart3,
    image: "/marketing/reports.png",
    alt: "The Reports & Analytics page, showing employee status and department headcount",
  },
  {
    title: "Leave",
    description: "Balances and requests, approved or pending",
    icon: CalendarDays,
    image: "/marketing/leave.png",
    alt: "The Leave page, showing a leave balance table and request history",
  },
  {
    title: "Recruiting",
    description: "Every candidate, from applied to hired",
    icon: Users2,
    image: "/marketing/candidates.png",
    alt: "The Candidates page, showing a recruiting pipeline with candidate status",
  },
  {
    title: "Goals",
    description: "Assigned goals and progress, tracked in one place",
    icon: Target,
    image: "/marketing/goals.png",
    alt: "The Goals page, showing assigned goals with progress and status",
  },
  {
    title: "Roles & Permissions",
    description: "Exactly what every role can and can't do",
    icon: ShieldCheck,
    image: "/marketing/roles.png",
    alt: "The Roles & Permissions page, showing a permission matrix by role",
  },
];

export function InteractivePreview() {
  const [selected, setSelected] = useState(0);
  const active = PREVIEWS[selected];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <div className="space-y-2">
        {PREVIEWS.map((item, index) => {
          const isActive = index === selected;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => setSelected(index)}
              className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                isActive
                  ? "border-transparent bg-card shadow-md ring-2 ring-violet-500/40"
                  : "border-transparent hover:bg-card/60"
              }`}
            >
              <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg shadow-sm ${iconClasses(index)}`}>
                <item.icon className="size-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                <p className="truncate text-xs text-muted-foreground">{item.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-xl shadow-indigo-500/10">
        <Image
          key={active.image}
          src={active.image}
          alt={active.alt}
          width={1440}
          height={800}
          className="w-full"
        />
      </div>
    </div>
  );
}
