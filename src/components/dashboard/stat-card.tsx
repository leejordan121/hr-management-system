import type { LucideIcon } from "lucide-react"
import Link from "next/link"

import { cn } from "@/lib/utils"

type StatCardProps = {
  label: string
  value?: string | number
  description?: string
  icon?: LucideIcon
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
  icon: Icon,
  comingSoon,
  href,
  className,
}: StatCardProps) {
  if (comingSoon) {
    return (
      <div
        className={cn(
          "rounded-xl border border-dashed p-4",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{label}</p>
          {Icon && <Icon className="size-4 shrink-0 text-muted-foreground/50" />}
        </div>
        <p className="mt-3 text-xs text-muted-foreground/70">
          Available once {comingSoon} ships
        </p>
      </div>
    )
  }

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" />}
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
          "block rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50",
          className,
        )}
      >
        {content}
      </Link>
    )
  }

  return (
    <div className={cn("rounded-xl border bg-card p-4", className)}>
      {content}
    </div>
  )
}
