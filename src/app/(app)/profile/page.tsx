import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { ProfileChangeRequest } from "@/lib/types/profile-change";

import { MyProfileManager } from "./my-profile-manager";

export type MyProfileData = {
  id: string;
  full_name: string | null;
  email: string;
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

export default async function MyProfilePage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data }, { data: pendingChanges }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, email, avatar_url, phone, gender, date_of_birth, nationality, address_line1, city, country, emergency_contact_name, emergency_contact_phone",
      )
      .eq("id", profile.id)
      .single<MyProfileData>(),
    supabase
      .from("profile_change_requests")
      .select("*")
      .eq("employee_id", profile.id)
      .eq("status", "pending")
      .returns<ProfileChangeRequest[]>(),
  ]);

  const pendingDateOfBirthChange =
    pendingChanges?.find((c) => c.field_name === "date_of_birth") ?? null;

  return (
    <>
      <SiteHeader title={t("/profile")} />
      <div className="flex-1 p-6">
        <MyProfileManager profile={data!} pendingDateOfBirthChange={pendingDateOfBirthChange} />
      </div>
    </>
  );
}
