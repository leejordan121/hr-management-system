export type CompanyEvent = {
  id: string;
  company_id: string;
  branch_id: string | null;
  department_id: string | null;
  title: string;
  description: string | null;
  event_date: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type CalendarEntryType = "holiday" | "event" | "leave" | "birthday" | "anniversary";

export type CalendarEntry = {
  type: CalendarEntryType;
  id: string;
  label: string;
};

export const CALENDAR_ENTRY_LABELS: Record<CalendarEntryType, string> = {
  holiday: "Holiday",
  event: "Event",
  leave: "On leave",
  birthday: "Birthday",
  anniversary: "Work anniversary",
};
