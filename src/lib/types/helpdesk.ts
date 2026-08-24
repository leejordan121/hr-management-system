export type TicketCategory = "payroll" | "benefits" | "it" | "leave" | "general" | "other";
export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

export type HelpdeskTicket = {
  id: string;
  company_id: string;
  employee_id: string;
  category: TicketCategory;
  title: string;
  status: TicketStatus;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
};

export type TicketMessage = {
  id: string;
  ticket_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  payroll: "Payroll",
  benefits: "Benefits",
  it: "IT",
  leave: "Leave",
  general: "General",
  other: "Other",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};
