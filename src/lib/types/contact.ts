export type ContactInquiry = {
  id: string;
  name: string;
  work_email: string;
  company_name: string | null;
  message: string;
  is_reviewed: boolean;
  created_at: string;
};
