import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase auth session on every request so Server Components
// always see a valid (non-expired) session.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do not remove: this refreshes the session and must run before any
  // other logic that reads the user.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const PUBLIC_PATHS = [
    "/login",
    "/signup",
    "/marketing",
    "/features",
    "/pricing",
    "/security",
    "/about",
    "/contact",
    "/auth/confirm",
    "/auth/auth-code-error",
    "/forgot-password",
    "/reset-password",
  ];
  const isPublicRoute = PUBLIC_PATHS.some((path) => request.nextUrl.pathname.startsWith(path));

  if (!user && !isPublicRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    return NextResponse.redirect(redirectUrl);
  }

  // A password check alone only gets a session to aal1. If the account has
  // an enrolled MFA factor, every route but the challenge page itself must
  // be blocked until the session steps up to aal2 -- otherwise a user could
  // skip the code prompt entirely by navigating straight to an app URL once
  // the aal1 cookie exists. Users with no enrolled factor always have
  // currentLevel === nextLevel, so this never triggers for them.
  if (user && !request.nextUrl.pathname.startsWith("/mfa-challenge")) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== aal.nextLevel) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/mfa-challenge";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return supabaseResponse;
}
