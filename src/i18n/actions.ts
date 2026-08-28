"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";

import { isLocale, LOCALE_COOKIE_NAME } from "./locales";

export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;

  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE_NAME, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  refresh();
}
