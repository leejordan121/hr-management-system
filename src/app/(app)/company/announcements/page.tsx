import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { SiteHeader } from "@/components/site-header";
import { appliesToEmployee } from "@/lib/holidays/resolve-holidays";
import { getCurrentProfile } from "@/lib/supabase/get-profile";
import { createClient } from "@/lib/supabase/server";
import type { Announcement } from "@/lib/types/announcement";
import type { Branch, Department } from "@/lib/types/company";

import { AnnouncementsManager } from "./announcements-manager";

export default async function AnnouncementsPage() {
  const t = await getTranslations("pageTitles");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role === "super_admin" || !profile.company_id) redirect("/");

  const supabase = await createClient();
  const [{ data: announcements }, { data: branches }, { data: departments }] =
    await Promise.all([
      supabase
        .from("announcements")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .returns<Announcement[]>(),
      supabase
        .from("branches")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Branch[]>(),
      supabase
        .from("departments")
        .select("*")
        .eq("company_id", profile.company_id)
        .order("name")
        .returns<Department[]>(),
    ]);

  const canManage = profile.role === "company_admin" || profile.role === "hr";
  const today = new Date().toISOString().slice(0, 10);

  // Admin/HR see everything company-wide (to manage it, regardless of
  // scope or expiry); everyone else only sees what actually applies to
  // them and hasn't expired yet -- a news feed, not a management list.
  const visibleAnnouncements = canManage
    ? (announcements ?? [])
    : (announcements ?? []).filter(
        (announcement) =>
          appliesToEmployee(announcement, {
            branch_id: profile.branch_id,
            department_id: profile.department_id,
          }) &&
          (!announcement.expires_at || announcement.expires_at >= today),
      );

  return (
    <>
      <SiteHeader title={t("/company/announcements")} />
      <div className="flex-1 p-6">
        <AnnouncementsManager
          announcements={visibleAnnouncements}
          branches={branches ?? []}
          departments={departments ?? []}
          canManage={canManage}
        />
      </div>
    </>
  );
}
