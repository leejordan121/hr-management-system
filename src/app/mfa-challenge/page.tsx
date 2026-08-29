"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { OctagonAlert, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { verifyLoginMfa } from "@/app/login/actions";
import { mfaCodeSchema, type MfaCodeInput } from "@/lib/validations/auth";

// Reached when middleware finds an authenticated (aal1) session that still
// needs to step up to aal2 -- e.g. the user closed the tab mid-prompt on
// /login and came back later, landing straight on some other app URL.
export default function MfaChallengePage() {
  const t = useTranslations("auth.login");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const form = useForm({
    resolver: zodResolver(mfaCodeSchema),
    defaultValues: { code: "" },
  });

  async function onSubmit(values: MfaCodeInput) {
    setLoading(true);
    setError(null);

    const result = await verifyLoginMfa(values);

    if (result.status === "error") {
      setError(result.message);
      setLoading(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1.5 text-center">
          <ShieldCheck className="mx-auto size-8 text-primary" />
          <h1 className="text-2xl font-semibold">{t("mfaCode")}</h1>
          <p className="text-sm text-muted-foreground">{t("mfaPrompt")}</p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("mfaCode")}</FormLabel>
                  <FormControl>
                    <Input
                      inputMode="numeric"
                      maxLength={6}
                      autoComplete="one-time-code"
                      autoFocus
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && (
              <Alert variant="destructive">
                <OctagonAlert />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("submitting") : t("mfaVerify")}
            </Button>
          </form>
        </Form>
      </div>
    </main>
  );
}
