"use client"

import { Star } from "lucide-react"

import { cn } from "@/lib/utils"

const SCALE = [1, 2, 3, 4, 5] as const

export function Rating({
  value,
  onChange,
  readOnly = false,
  className,
}: {
  value: number | null
  onChange?: (value: number) => void
  readOnly?: boolean
  className?: string
}) {
  return (
    <div className={cn("flex items-center gap-0.5", className)} role={readOnly ? undefined : "radiogroup"}>
      {SCALE.map((n) => {
        const filled = value !== null && n <= value
        if (readOnly) {
          return (
            <Star
              key={n}
              className={cn("size-4", filled ? "fill-warning text-warning" : "text-muted-foreground/30")}
            />
          )
        }
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} out of 5`}
            onClick={() => onChange?.(n)}
            className="rounded-sm p-0.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <Star className={cn("size-5", filled ? "fill-warning text-warning" : "text-muted-foreground/30 hover:text-warning/60")} />
          </button>
        )
      })}
    </div>
  )
}
