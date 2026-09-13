import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getGateState } from "@/lib/subscription/get-gate-state";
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

  // The proxy has already redirected a blocked company's traffic to
  // /billing or /subscription-paused for every other route -- this is
  // purely so the sidebar can render a stripped-down nav instead of a
  // page of dead links, not a second redirect.
  const gate = await getGateState();
  const subscriptionLocked = gate.blocked;

  return (
    <SidebarProvider>
      <AppSidebar profile={profile} subscriptionLocked={subscriptionLocked} />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}
