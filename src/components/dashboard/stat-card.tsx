import type { LucideIcon } from "lucide-react"
import { getTranslations } from "next-intl/server"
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
  icon?: LucideIcon
  tone?: Tone
  /** Module name this widget's data depends on, e.g. "Attendance (Module 7)".
   *  When set, the tile renders as a labeled placeholder instead of a value. */
  comingSoon?: string
  /** When set, the tile becomes a link (e.g. to a filtered list view). */
  href?: string
  className?: string
}

export async function StatCard({
  label,
  value,
  description,
  icon: Icon,
  tone = "muted",
  comingSoon,
  href,
  className,
}: StatCardProps) {
  if (comingSoon) {
    const t = await getTranslations("statCard")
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
          {Icon && <Icon className="size-4 shrink-0 text-muted-foreground/40" />}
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
        {Icon && (
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              TONE_CLASSES[tone],
            )}
          >
            <Icon className="size-4" />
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
