"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, OctagonAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
import { SIGNUP_PLAN_VALUES, signupSchema, type SignupInput } from "@/lib/validations/auth";

import { signUpCompany } from "./actions";

const PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  business: "Business",
  professional: "Professional",
  enterprise: "Enterprise",
};

function planFromSearchParam(raw: string | null): SignupInput["plan"] {
  return (SIGNUP_PLAN_VALUES as readonly string[]).includes(raw ?? "")
    ? (raw as SignupInput["plan"])
    : "starter";
}

export default function SignupPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const plan = planFromSearchParam(searchParams.get("plan"));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const t = useTranslations("auth.signup");

  const form = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { companyName: "", fullName: "", email: "", password: "", plan },
  });

  async function onSubmit(values: SignupInput) {
    setLoading(true);
    setError(null);

    const result = await signUpCompany(values);

    if ("error" in result) {
      setError(result.error);
      setLoading(false);
      return;
    }

    if (result.requiresConfirmation) {
      router.push(`/signup/check-email?email=${encodeURIComponent(values.email)}`);
    } else {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-950 to-fuchsia-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-indigo-500/25 blur-[100px]" />
        <div className="pointer-events-none absolute -right-24 bottom-0 size-96 rounded-full bg-fuchsia-500/20 blur-[100px]" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="relative flex items-center gap-2 text-sm font-medium">
          <div className="flex size-8 items-center justify-center rounded-lg bg-white/15">
            <Building2 className="size-4" />
          </div>
          HR Solutions
        </div>
        <div className="relative space-y-3">
          <h1 className="text-3xl font-semibold text-balance">
            {t("heroTitle")}
          </h1>
          <p className="max-w-md text-sm text-violet-100/80">
            {t("heroSubtitle")}
          </p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-1.5 text-center lg:text-left">
            <h2 className="text-2xl font-semibold">{t("heading")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("alreadyHaveAccount")}{" "}
              <Link href="/login" className="text-primary underline underline-offset-4">
                {t("signIn")}
              </Link>
            </p>
            <p className="text-sm text-muted-foreground">
              {t("planNotice", { plan: PLAN_LABELS[plan] ?? plan })}
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("companyName")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="organization" placeholder="Acme Inc." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("yourName")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="name" placeholder="Jane Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("workEmail")}</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("password")}</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" {...field} />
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

              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-violet-500/25 hover:from-indigo-500 hover:to-violet-500"
                disabled={loading}
              >
                {loading ? t("submitting") : t("submit")}
              </Button>
            </form>
          </Form>
        </div>
      </div>
    </main>
  );
}
