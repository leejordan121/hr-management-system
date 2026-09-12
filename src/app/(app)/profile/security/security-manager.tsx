"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LogOut, ShieldCheck, ShieldOff, ShieldPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/client";
import { z } from "zod";

import type { LoginHistoryRow } from "./page";


const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code") });
const currentPasswordSchema = z.object({ password: z.string().min(1, "Current password is required") });

function formatDateTime(d: string): string {
  return new Date(d).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function SecurityManager({
  history,
  initialEnrolled,
}: {
  history: LoginHistoryRow[];
  initialEnrolled: boolean;
}) {
  const t = useTranslations("modules.security");
  const tc = useTranslations("common");
  const supabase = createClient();

  const [enrolled, setEnrolled] = useState(initialEnrolled);
  const [enrolling, setEnrolling] = useState(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [disableOpen, setDisableOpen] = useState(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  const codeForm = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });
  const disableForm = useForm({
    resolver: zodResolver(currentPasswordSchema),
    defaultValues: { password: "" },
  });

  async function refreshFactors() {
    const { data } = await supabase.auth.mfa.listFactors();
    const totp = data?.totp?.[0] ?? null;
    setEnrolled(!!totp);
  }

  async function startEnroll() {
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    if (error) {
      toast.error(error.message);
      return;
    }
    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret);
    setEnrolling(true);
  }

  async function confirmEnroll(values: { code: string }) {
    if (!factorId) return;
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: values.code });
    if (error) {
      toast.error(t("invalidCode"));
      return;
    }
    toast.success(t("twoFactorEnabled"));
    setEnrolling(false);
    setQrCode(null);
    setSecret(null);
    codeForm.reset();
    await refreshFactors();
  }

  async function confirmDisable(values: { password: string }) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return;

    // signInWithPassword issues a brand-new (password-only, aal1) session,
    // silently replacing whatever session we already had -- including the
    // aal2 session unenroll below requires. Capture the current session
    // first and restore it after the password check, or unenroll always
    // fails with "AAL2 required to unenroll verified factor" even though
    // the password was correct.
    const {
      data: { session: currentSession },
    } = await supabase.auth.getSession();

    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: values.password,
    });
    if (reauthError) {
      toast.error(t("incorrectPassword"));
      return;
    }

    if (currentSession) {
      await supabase.auth.setSession({
        access_token: currentSession.access_token,
        refresh_token: currentSession.refresh_token,
      });
    }

    const { data } = await supabase.auth.mfa.listFactors();
    const totp = data?.totp?.[0];
    if (!totp) {
      setDisableOpen(false);
      await refreshFactors();
      return;
    }

    const { error } = await supabase.auth.mfa.unenroll({ factorId: totp.id });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("twoFactorDisabled"));
    setDisableOpen(false);
    disableForm.reset();
    await refreshFactors();
  }

  async function handleSignOutOthers() {
    setSigningOutOthers(true);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setSigningOutOthers(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("signedOutOthers"));
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("twoFactorAuth")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {enrolled ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-success" />
                <div>
                  <p className="text-sm font-medium">{t("twoFactorEnabledLabel")}</p>
                  <p className="text-xs text-muted-foreground">{t("twoFactorEnabledDescription")}</p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => setDisableOpen(true)}>
                <ShieldOff />
                {t("disableTwoFactor")}
              </Button>
            </div>
          ) : enrolling ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t("scanQrCode")}</p>
              {qrCode && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrCode} alt={t("qrCodeAlt")} className="size-40" />
              )}
              {secret && (
                <p className="rounded-md bg-muted p-2 font-mono text-xs break-all">{secret}</p>
              )}
              <Form {...codeForm}>
                <form onSubmit={codeForm.handleSubmit(confirmEnroll)} className="flex items-end gap-2">
                  <FormField
                    control={codeForm.control}
                    name="code"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel>{t("enterCodeToConfirm")}</FormLabel>
                        <FormControl>
                          <Input inputMode="numeric" maxLength={6} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit">{t("confirm")}</Button>
                </form>
              </Form>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{t("twoFactorDisabledLabel")}</p>
                <p className="text-xs text-muted-foreground">{t("noBackupCodesNotice")}</p>
              </div>
              <Button size="sm" onClick={startEnroll}>
                <ShieldPlus />
                {t("enableTwoFactor")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("sessions")}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{t("signOutOthersDescription")}</p>
          <Button variant="outline" size="sm" onClick={handleSignOutOthers} disabled={signingOutOthers}>
            <LogOut />
            {signingOutOthers ? tc("saving") : t("signOutOthers")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("loginHistory")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("when")}</TableHead>
                  <TableHead>{t("device")}</TableHead>
                  <TableHead>{t("ipAddress")}</TableHead>
                  <TableHead>{tc("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                      {t("noLoginHistory")}
                    </TableCell>
                  </TableRow>
                ) : (
                  history.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-muted-foreground">{formatDateTime(row.created_at)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {[row.browser, row.os].filter(Boolean).join(" · ") || "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{row.ip_address ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={row.success ? "success" : "destructive"}>
                          {row.success
                            ? t("succeeded")
                            : t(`failureReason.${row.failure_reason ?? "invalid_credentials"}`)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("disableTwoFactor")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("confirmPasswordToDisable")}</p>
          <Form {...disableForm}>
            <form onSubmit={disableForm.handleSubmit(confirmDisable)} className="space-y-4">
              <FormField
                control={disableForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("currentPassword")}</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="current-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDisableOpen(false)}>
                  {tc("cancel")}
                </Button>
                <Button type="submit" variant="destructive">
                  {t("disableTwoFactor")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
