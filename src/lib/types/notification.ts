export type NotificationType =
  | "approval_decision"
  | "policy_published"
  | "asset_assigned"
  | "ticket_message"
  | "ticket_status_changed"
  | "announcement";

export type Notification = {
  id: string;
  company_id: string;
  recipient_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  approval_decision: "Approval",
  policy_published: "Policy",
  asset_assigned: "Asset",
  ticket_message: "Helpdesk",
  ticket_status_changed: "Helpdesk",
  announcement: "Announcement",
};

export const NOTIFICATION_TYPE_VALUES: NotificationType[] = [
  "approval_decision",
  "policy_published",
  "asset_assigned",
  "ticket_message",
  "ticket_status_changed",
  "announcement",
];

// One row per employee, shown to nobody but that employee (see
// 0055_module45_notification_preferences.sql).
export type NotificationPreferences = {
  employee_id: string;
  company_id: string;
  muted_types: NotificationType[];
  updated_at: string;
};
