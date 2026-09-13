import { LockKeyhole } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { signOut } from "@/app/actions";

// Reached by manager/employee once their company's subscription is
// paused/trial-expired -- the proxy (src/lib/supabase/middleware.ts)
// redirects here for every other route. Deliberately has zero data
// fetching: nothing on this page should ever depend on RLS working for a
// paused company.
export default async function SubscriptionPausedPage() {
  const t = await getTranslations("subscriptionPaused");

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6 text-center">
        <LockKeyhole className="mx-auto size-8 text-muted-foreground" />
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold">{t("heading")}</h1>
          <p className="text-sm text-muted-foreground">{t("body")}</p>
        </div>
        <form action={signOut}>
          <Button type="submit" variant="outline" className="w-full">
            {t("signOut")}
          </Button>
        </form>
      </div>
    </main>
  );
}
