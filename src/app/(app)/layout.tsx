import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getCurrentProfile } from "@/lib/supabase/get-profile";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCurrentProfile();

  // The proxy already gates unauthenticated requests; a missing profile
  // here means the handle_new_user trigger didn't run for this account.
  if (!profile) {
    redirect("/login");
  }

  return (
    <SidebarProvider>
      <AppSidebar profile={profile} />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}
