import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE_NAME } from "./locales";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;

  let locale = DEFAULT_LOCALE;
  if (cookieLocale && isLocale(cookieLocale)) {
    locale = cookieLocale;
  } else {
    // No cookie yet (first visit) -- fall back to the browser's preferred
    // language so a French-speaking visitor doesn't see English by default.
    const acceptLanguage = (await headers()).get("accept-language");
    const preferred = acceptLanguage?.split(",")[0]?.split("-")[0];
    if (preferred && isLocale(preferred)) locale = preferred;
  }

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
