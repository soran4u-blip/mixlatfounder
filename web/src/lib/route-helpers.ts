import "server-only";
import { isLocale, type Locale } from "./i18n";

/** Reject cross-site form posts to route handlers (server actions get this check from Next.js). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  return !origin || new URL(origin).host === new URL(req.url).host;
}

export function formLang(form: FormData): Locale {
  const l = String(form.get("lang") ?? "en");
  return isLocale(l) ? l : "en";
}

/** 303 so the browser follows with GET after a POST. */
export const seeOther = (req: Request, path: string) => Response.redirect(new URL(path, req.url), 303);
