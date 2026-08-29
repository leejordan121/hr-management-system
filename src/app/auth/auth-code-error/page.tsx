import { OctagonAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export default async function AuthCodeErrorPage() {
  const t = await getTranslations("auth.authCodeError");

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <OctagonAlert className="mx-auto size-10 text-destructive" />
        <h1 className="text-xl font-semibold">{t("heading")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
        <Button nativeButton={false} render={<Link href="/login" />}>
          {t("backToLogin")}
        </Button>
      </div>
    </main>
  );
}
