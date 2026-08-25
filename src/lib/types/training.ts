export type EmployeeTrainingStatus = "enrolled" | "completed" | "dropped";

export type TrainingCourse = {
  id: string;
  company_id: string;
  name: string;
  instructor: string | null;
  provider: string | null;
  duration: string | null;
  cost: number | null;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type EmployeeTraining = {
  id: string;
  employee_id: string;
  course_id: string;
  status: EmployeeTrainingStatus;
  completion_date: string | null;
  certificate_file_path: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const EMPLOYEE_TRAINING_STATUS_LABELS: Record<EmployeeTrainingStatus, string> = {
  enrolled: "Enrolled",
  completed: "Completed",
  dropped: "Dropped",
};
