"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft, ChevronRight, MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getMonthGridDates } from "@/lib/calendar/month-grid";
import type { Branch, Department } from "@/lib/types/company";
import {
  CALENDAR_ENTRY_LABELS,
  type CalendarEntry,
  type CalendarEntryType,
  type CompanyEvent,
} from "@/lib/types/company-event";
import { cn } from "@/lib/utils";
import { companyEventSchema, type CompanyEventInput } from "@/lib/validations/company-event";

import { createCompanyEvent, deleteCompanyEvent, updateCompanyEvent } from "./actions";

const NONE = "__none__";
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_VISIBLE_PER_DAY = 3;

const DOT_COLOR: Record<CalendarEntryType, string> = {
  holiday: "bg-rose-500",
  event: "bg-violet-500",
  leave: "bg-amber-500",
  birthday: "bg-pink-500",
  anniversary: "bg-emerald-500",
};

function shiftMonth(year: number, month: number, delta: number) {
  let m = month + delta;
  let y = year;
  if (m < 1) {
    m = 12;
    y -= 1;
  } else if (m > 12) {
    m = 1;
    y += 1;
  }
  return { year: y, month: m };
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Building a real Date (even a UTC one) and formatting it with
// toLocaleDateString would interpret that instant in the browser's local
// timezone, which can roll it back to the previous month -- same class of
// bug fixed in business-days.ts. Since year/month are already known, there's
// no need to go through Date at all.
function monthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

function dayNumber(dateStr: string): number {
  return Number(dateStr.slice(8, 10));
}

export function CalendarManager({
  year,
  month,
  entriesByDate,
  companyEvents,
  branches,
  departments,
  canManage,
}: {
  year: number;
  month: number;
  entriesByDate: Record<string, CalendarEntry[]>;
  companyEvents: CompanyEvent[];
  branches: Branch[];
  departments: Department[];
  canManage: boolean;
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [newFormNonce, setNewFormNonce] = useState(0);
  const [creatingDate, setCreatingDate] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<CompanyEvent | null>(null);
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const companyEventsById = useMemo(
    () => new Map(companyEvents.map((e) => [e.id, e])),
    [companyEvents],
  );

  const gridDates = useMemo(() => getMonthGridDates(year, month), [year, month]);
  const weeks = useMemo(() => {
    const rows: string[][] = [];
    for (let i = 0; i < gridDates.length; i += 7) rows.push(gridDates.slice(i, i + 7));
    return rows;
  }, [gridDates]);

  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const today = new Date().toISOString().slice(0, 10);
  const todayYearMonth = today.slice(0, 7);
  const currentYearMonth = `${year}-${String(month).padStart(2, "0")}`;

  function openCreateFor(date: string) {
    setEditingEvent(null);
    setCreatingDate(date);
    setNewFormNonce((n) => n + 1);
    setFormOpen(true);
  }

  function openEditFor(entry: CalendarEntry) {
    const event = companyEventsById.get(entry.id);
    if (!event) return;
    setEditingEvent(event);
    setCreatingDate(null);
    setFormOpen(true);
  }

  function handleDelete(eventId: string) {
    startTransition(async () => {
      const result = await deleteCompanyEvent(eventId);
      if ("error" in result) toast.error(result.error);
      else {
        toast.success("Event deleted");
        setDeletingEventId(null);
      }
    });
  }

  const dayDialogEntries = selectedDate ? (entriesByDate[selectedDate] ?? []) : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Link
            href={`?year=${prev.year}&month=${prev.month}`}
            className={buttonVariants({ variant: "outline", size: "icon-sm" })}
          >
            <ChevronLeft />
          </Link>
          <h2 className="w-44 text-center text-lg font-semibold">{monthLabel(year, month)}</h2>
          <Link
            href={`?year=${next.year}&month=${next.month}`}
            className={buttonVariants({ variant: "outline", size: "icon-sm" })}
          >
            <ChevronRight />
          </Link>
          {currentYearMonth !== todayYearMonth && (
            <Link href="?" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Today
            </Link>
          )}
        </div>
        {canManage && (
          <Button onClick={() => openCreateFor(today)}>
            <Plus />
            New event
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {(Object.keys(CALENDAR_ENTRY_LABELS) as CalendarEntryType[]).map((type) => (
          <span key={type} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", DOT_COLOR[type])} />
            {CALENDAR_ENTRY_LABELS[type]}
          </span>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
        <div className="grid grid-cols-7 border-b bg-muted/40">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="p-2 text-center text-xs font-medium text-muted-foreground">
              {label}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} className="grid grid-cols-7 border-b last:border-b-0">
            {week.map((date) => {
              const entries = entriesByDate[date] ?? [];
              const visible = entries.slice(0, MAX_VISIBLE_PER_DAY);
              const overflow = entries.length - visible.length;
              const inCurrentMonth = date.slice(0, 7) === currentYearMonth;
              const isToday = date === today;

              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className={cn(
                    "flex min-h-24 flex-col items-stretch gap-1 border-r p-1.5 text-left last:border-r-0 hover:bg-muted/40",
                    !inCurrentMonth && "bg-muted/20 text-muted-foreground/50",
                  )}
                >
                  <span
                    className={cn(
                      "self-start text-xs",
                      isToday && "flex size-5 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground",
                    )}
                  >
                    {dayNumber(date)}
                  </span>
                  <div className="space-y-0.5">
                    {visible.map((entry) => (
                      <div key={entry.id} className="flex items-center gap-1 truncate text-[10px]">
                        <span className={cn("size-1.5 shrink-0 rounded-full", DOT_COLOR[entry.type])} />
                        <span className="truncate">{entry.label}</span>
                      </div>
                    ))}
                    {overflow > 0 && (
                      <div className="text-[10px] text-muted-foreground">+{overflow} more</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <Dialog open={!!selectedDate && !formOpen} onOpenChange={(open) => !open && setSelectedDate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedDate &&
                new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
            </DialogTitle>
          </DialogHeader>
          {dayDialogEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing on the calendar for this day.</p>
          ) : (
            <div className="space-y-2">
              {dayDialogEntries.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <div className="flex items-center gap-2">
                    <span className={cn("size-2 rounded-full", DOT_COLOR[entry.type])} />
                    <div>
                      <p className="text-sm">{entry.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {CALENDAR_ENTRY_LABELS[entry.type]}
                      </p>
                    </div>
                  </div>
                  {canManage && entry.type === "event" && (
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEditFor(entry)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingEventId(entry.id)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              ))}
            </div>
          )}
          {canManage && selectedDate && (
            <DialogFooter>
              <Button variant="outline" onClick={() => openCreateFor(selectedDate)}>
                <Plus />
                Add event on this day
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {formOpen && (creatingDate || editingEvent) && (
        <EventFormDialog
          key={editingEvent?.id ?? `new-${newFormNonce}`}
          open={formOpen}
          onOpenChange={(open) => {
            setFormOpen(open);
            if (!open) {
              setEditingEvent(null);
              setCreatingDate(null);
            }
          }}
          date={editingEvent?.event_date ?? creatingDate!}
          existingEvent={editingEvent}
          branches={branches}
          departments={departments}
        />
      )}

      <Dialog open={!!deletingEventId} onOpenChange={(open) => !open && setDeletingEventId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete event</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This can&apos;t be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingEventId(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={() => deletingEventId && handleDelete(deletingEventId)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EventFormDialog({
  open,
  onOpenChange,
  date,
  existingEvent,
  branches,
  departments,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  existingEvent: CompanyEvent | null;
  branches: Branch[];
  departments: Department[];
}) {
  const [isPending, startTransition] = useTransition();
  const eventId = existingEvent?.id ?? null;

  const form = useForm({
    resolver: zodResolver(companyEventSchema),
    defaultValues: {
      title: existingEvent?.title ?? "",
      description: existingEvent?.description ?? "",
      event_date: existingEvent?.event_date ?? date,
      branch_id: existingEvent?.branch_id ?? "",
      department_id: existingEvent?.department_id ?? "",
    },
  });

  const branchItems = useMemo(
    () => ({ [NONE]: "None", ...Object.fromEntries(branches.map((b) => [b.id, b.name])) }),
    [branches],
  );
  const departmentItems = useMemo(
    () => ({ [NONE]: "None", ...Object.fromEntries(departments.map((d) => [d.id, d.name])) }),
    [departments],
  );

  function onSubmit(values: CompanyEventInput) {
    startTransition(async () => {
      const result = eventId
        ? await updateCompanyEvent(eventId, values)
        : await createCompanyEvent(values);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(eventId ? "Event updated" : "Event created");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{eventId ? "Edit event" : "New event"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="All-hands meeting" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="event_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="branch_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Branch (optional)</FormLabel>
                    <Select
                      items={branchItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>None</SelectItem>
                        {branches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="department_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department (optional)</FormLabel>
                    <Select
                      items={departmentItems}
                      value={field.value || NONE}
                      onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>None</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Leave both branch and department empty for a company-wide event.
            </p>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : eventId ? "Save changes" : "Create event"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
