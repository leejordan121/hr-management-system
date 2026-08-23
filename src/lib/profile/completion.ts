// The fields an employee can actually fill in themselves via the
// self-service "My Profile" page -- deliberately excludes employment/org
// fields (job title, employment type, etc.) since those are HR-managed and
// an employee has no way to act on them, which would leave the percentage
// permanently stuck below 100% for most people.
export type ProfileCompletionFields = {
  avatar_url: string | null;
  phone: string | null;
  gender: string | null;
  date_of_birth: string | null;
  nationality: string | null;
  address_line1: string | null;
  city: string | null;
  country: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
};

const COMPLETION_KEYS: (keyof ProfileCompletionFields)[] = [
  "avatar_url",
  "phone",
  "gender",
  "date_of_birth",
  "nationality",
  "address_line1",
  "city",
  "country",
  "emergency_contact_name",
  "emergency_contact_phone",
];

export function computeProfileCompletion(profile: ProfileCompletionFields): {
  percent: number;
  filledCount: number;
  totalCount: number;
} {
  const filledCount = COMPLETION_KEYS.filter((key) => {
    const value = profile[key];
    return typeof value === "string" && value.trim() !== "";
  }).length;
  const totalCount = COMPLETION_KEYS.length;
  return { percent: Math.round((filledCount / totalCount) * 100), filledCount, totalCount };
}
