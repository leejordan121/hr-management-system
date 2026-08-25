export type SkillCategory = "technical" | "soft" | "language" | "other";
export type ProficiencyLevel = "beginner" | "intermediate" | "advanced" | "expert";

export type Skill = {
  id: string;
  company_id: string;
  name: string;
  category: SkillCategory;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type EmployeeSkill = {
  id: string;
  employee_id: string;
  skill_id: string;
  proficiency_level: ProficiencyLevel;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Certification = {
  id: string;
  company_id: string;
  employee_id: string;
  name: string;
  issuing_organization: string | null;
  credential_id: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  certificate_file_path: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  technical: "Technical",
  soft: "Soft Skill",
  language: "Language",
  other: "Other",
};

export const PROFICIENCY_LEVEL_LABELS: Record<ProficiencyLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
};

export type CertificationStatus = "active" | "expiring_soon" | "expired";

export const CERTIFICATION_STATUS_LABELS: Record<CertificationStatus, string> = {
  active: "Active",
  expiring_soon: "Expiring Soon",
  expired: "Expired",
};

const EXPIRING_SOON_DAYS = 60;

// Derived, never stored -- a status column would silently go stale the day
// after expiry passes unnoticed. today defaults to `new Date()` but takes
// an override so callers (and any future tests) can pin it.
export function getCertificationStatus(
  expiryDate: string | null,
  today: Date = new Date(),
): CertificationStatus {
  if (!expiryDate) return "active";
  const expiry = new Date(`${expiryDate}T00:00:00`);
  const daysUntilExpiry = Math.floor((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (daysUntilExpiry < 0) return "expired";
  if (daysUntilExpiry <= EXPIRING_SOON_DAYS) return "expiring_soon";
  return "active";
}
