"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import Link from "next/link"

import { cn } from "@/lib/utils"

const TONE_CLASSES = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  destructive: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
} as const

type Tone = keyof typeof TONE_CLASSES

type StatCardProps = {
  label: string
  value?: string | number
  description?: string
  /** A rendered icon element, e.g. `<Users className="size-4" />` -- not a
   *  component reference. StatCard is a Client Component, and only plain
   *  serializable values (including already-rendered elements) can cross
   *  the Server-to-Client Component boundary; a bare component reference
   *  cannot. */
  icon?: ReactNode
  tone?: Tone
  /** Module name this widget's data depends on, e.g. "Attendance (Module 7)".
   *  When set, the tile renders as a labeled placeholder instead of a value. */
  comingSoon?: string
  /** When set, the tile becomes a link (e.g. to a filtered list view). */
  href?: string
  className?: string
}

export function StatCard({
  label,
  value,
  description,
  icon,
  tone = "muted",
  comingSoon,
  href,
  className,
}: StatCardProps) {
  const t = useTranslations("statCard")

  if (comingSoon) {
    return (
      <div
        className={cn(
          "rounded-xl border border-dashed p-4 opacity-70",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <p className="text-sm text-muted-foreground">{label}</p>
            <span className="rounded-full border border-dashed px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-muted-foreground/70 uppercase">
              {t("soon")}
            </span>
          </div>
          {icon && <span className="shrink-0 text-muted-foreground/40 [&>svg]:size-4">{icon}</span>}
        </div>
        <p className="mt-3 text-xs text-muted-foreground/70">
          {t("availableOnceShips", { module: comingSoon })}
        </p>
      </div>
    )
  }

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {icon && (
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              TONE_CLASSES[tone],
            )}
          >
            {icon}
          </div>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
    </>
  )

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          "block rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md",
          className,
        )}
      >
        {content}
      </Link>
    )
  }

  return (
    <div className={cn("rounded-xl border bg-card p-4 shadow-sm", className)}>
      {content}
    </div>
  )
}
