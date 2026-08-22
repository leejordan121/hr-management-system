import { appliesToEmployee, resolveHolidayDatesInRange } from "@/lib/holidays/resolve-holidays";
import type { CalendarEntry } from "@/lib/types/company-event";

type EmployeeScope = { branch_id: string | null; department_id: string | null };

type HolidayRow = {
  id: string;
  name: string;
  date: string;
  is_recurring: boolean;
  branch_id: string | null;
  department_id: string | null;
};

type CompanyEventRow = {
  id: string;
  title: string;
  event_date: string;
  branch_id: string | null;
  department_id: string | null;
};

type LeaveRow = {
  id: string;
  start_date: string;
  end_date: string;
  employee_name: string;
};

type ProfileDateRow = {
  id: string;
  full_name: string | null;
  date_of_birth: string | null;
  joining_date: string | null;
};

// A birthday/work-anniversary always recurs every year (unlike holidays,
// which have their own is_recurring flag) -- given just the month/day, find
// every calendar date within [startDate, endDate] it lands on, spanning
// however many years that range covers. Same shape as
// resolveHolidayDatesInRange's recurring-holiday branch.
function datesOfMonthDayInRange(sourceDate: string, startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  const [, month, day] = sourceDate.split("-");

  for (let year = start.getFullYear(); year <= end.getFullYear(); year++) {
    const candidate = `${year}-${month}-${day}`;
    const candidateDate = new Date(`${candidate}T00:00:00`);
    if (candidateDate >= start && candidateDate <= end) {
      dates.push(candidate);
    }
  }
  return dates;
}

function addEntry(byDate: Map<string, CalendarEntry[]>, date: string, entry: CalendarEntry) {
  const existing = byDate.get(date);
  if (existing) existing.push(entry);
  else byDate.set(date, [entry]);
}

export function buildMonthCalendar({
  gridStart,
  gridEnd,
  holidays,
  companyEvents,
  leaveRequests,
  profiles,
  viewerScope,
}: {
  gridStart: string;
  gridEnd: string;
  holidays: HolidayRow[];
  companyEvents: CompanyEventRow[];
  leaveRequests: LeaveRow[];
  profiles: ProfileDateRow[];
  // null = don't scope-filter holidays/events (admin/hr managing everything,
  // same "see it all to manage it" treatment Holidays already gives them).
  viewerScope: EmployeeScope | null;
}): Map<string, CalendarEntry[]> {
  const byDate = new Map<string, CalendarEntry[]>();
  const inScope = (row: EmployeeScope) => !viewerScope || appliesToEmployee(row, viewerScope);

  for (const holiday of holidays) {
    if (!inScope(holiday)) continue;
    // Scope filtering already happened above -- pass the holiday as its own
    // "employee" so resolveHolidayDatesInRange's internal appliesToEmployee
    // check trivially matches instead of filtering again.
    const dates = resolveHolidayDatesInRange([holiday], gridStart, gridEnd, viewerScope ?? holiday);
    for (const date of dates) {
      addEntry(byDate, date, { type: "holiday", id: holiday.id, label: holiday.name });
    }
  }

  for (const event of companyEvents) {
    if (!inScope(event)) continue;
    if (event.event_date < gridStart || event.event_date > gridEnd) continue;
    addEntry(byDate, event.event_date, { type: "event", id: event.id, label: event.title });
  }

  for (const leave of leaveRequests) {
    const start = leave.start_date < gridStart ? gridStart : leave.start_date;
    const end = leave.end_date > gridEnd ? gridEnd : leave.end_date;
    const cursor = new Date(`${start}T00:00:00`);
    const endDate = new Date(`${end}T00:00:00`);
    while (cursor <= endDate) {
      const dateStr = cursor.toISOString().slice(0, 10);
      addEntry(byDate, dateStr, {
        type: "leave",
        id: `${leave.id}-${dateStr}`,
        label: `${leave.employee_name} · On leave`,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  for (const profile of profiles) {
    const name = profile.full_name ?? "Someone";

    if (profile.date_of_birth) {
      for (const date of datesOfMonthDayInRange(profile.date_of_birth, gridStart, gridEnd)) {
        addEntry(byDate, date, { type: "birthday", id: `${profile.id}-${date}`, label: `${name} · Birthday` });
      }
    }

    if (profile.joining_date) {
      const joiningYear = Number(profile.joining_date.slice(0, 4));
      for (const date of datesOfMonthDayInRange(profile.joining_date, gridStart, gridEnd)) {
        const years = Number(date.slice(0, 4)) - joiningYear;
        if (years < 1) continue;
        addEntry(byDate, date, {
          type: "anniversary",
          id: `${profile.id}-${date}`,
          label: `${name} · ${years} yr${years === 1 ? "" : "s"} anniversary`,
        });
      }
    }
  }

  return byDate;
}
