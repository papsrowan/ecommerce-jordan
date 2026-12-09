import createMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  DEFAULT_LOCALE,
  LOCALES,
  routing,
  type AppLocale,
} from "@/i18n/routing";
import { SESSION_COOKIE_NAME } from "@/modules/auth/constants";

const intlMiddleware = createMiddleware(routing);

const PROTECTED_CUSTOMER_PREFIXES = ["/account", "/checkout"];

function isKnownLocale(value: string | undefined): value is AppLocale {
  return Boolean(value && (LOCALES as readonly string[]).includes(value));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Back-office /admin reste hors préfixe de langue
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);
    if (!hasSessionCookie) {
      const loginUrl = new URL(`/${DEFAULT_LOCALE}/auth/login`, request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  const segments = pathname.split("/");
  const maybeLocale = segments[1];
  const hasLocalePrefix = isKnownLocale(maybeLocale);
  const strippedPath = hasLocalePrefix
    ? `/${segments.slice(2).join("/")}`
    : pathname;

  const isProtectedCustomerRoute = PROTECTED_CUSTOMER_PREFIXES.some(
    (prefix) =>
      strippedPath === prefix || strippedPath.startsWith(`${prefix}/`),
  );

  if (isProtectedCustomerRoute && !request.cookies.has(SESSION_COOKIE_NAME)) {
    const cookieLocale = request.cookies.get("NEXT_LOCALE")?.value;
    const targetLocale: AppLocale = hasLocalePrefix
      ? maybeLocale
      : isKnownLocale(cookieLocale)
        ? cookieLocale
        : DEFAULT_LOCALE;
    const loginUrl = new URL(`/${targetLocale}/auth/login`, request.url);
    const targetNext = hasLocalePrefix
      ? pathname
      : `/${targetLocale}${strippedPath}`;
    loginUrl.searchParams.set("next", targetNext);
    return NextResponse.redirect(loginUrl);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
