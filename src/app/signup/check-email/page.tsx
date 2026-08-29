"use client";

import { MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { resendConfirmation } from "./actions";

export default function CheckEmailPage() {
  const t = useTranslations("auth.checkEmail");
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(false);

  async function handleResend() {
    setSending(true);
    const result = await resendConfirmation(email);
    setSending(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success(t("resendSuccess"));
    setCooldown(true);
    setTimeout(() => setCooldown(false), 30_000);
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <MailCheck className="mx-auto size-10 text-primary" />
        <h1 className="text-xl font-semibold">{t("heading")}</h1>
        <p className="text-sm text-muted-foreground">
          {email ? t("descriptionWithEmail", { email }) : t("description")}
        </p>
        <Button
          variant="outline"
          onClick={handleResend}
          disabled={sending || cooldown || !email}
        >
          {sending ? t("resending") : t("resend")}
        </Button>
        <p className="text-sm text-muted-foreground">
          <Link href="/login" className="underline underline-offset-4">
            {t("backToLogin")}
          </Link>
        </p>
      </div>
    </main>
  );
}
