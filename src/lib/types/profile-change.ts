export type ProfileChangeStatus = "pending" | "approved" | "rejected";

export type ProfileChangeRequest = {
  id: string;
  company_id: string;
  employee_id: string;
  field_name: "date_of_birth";
  old_value: string | null;
  new_value: string;
  status: ProfileChangeStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
};

export const PROFILE_CHANGE_FIELD_LABELS: Record<ProfileChangeRequest["field_name"], string> = {
  date_of_birth: "Date of birth",
};
