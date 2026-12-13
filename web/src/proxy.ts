import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["en", "ar"];

function preferredLocale(request: NextRequest): string {
  const saved = request.cookies.get("mixlat_lang")?.value;
  if (saved && LOCALES.includes(saved)) return saved;
  const accept = request.headers.get("accept-language") ?? "";
  const first = accept.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("ar") || first.startsWith("ku") ? "ar" : "en";
}

/** Sends any path without /en or /ar to the visitor's preferred language. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (hasLocale) {
    // Lets server code know which page was asked for (e.g. to send people back there after signing in).
    const headers = new Headers(request.headers);
    headers.set("x-mixlat-path", pathname + request.nextUrl.search);
    return NextResponse.next({ request: { headers } });
  }
  const url = request.nextUrl.clone();
  url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|api|favicon.ico|.*\\..*).*)"],
};
