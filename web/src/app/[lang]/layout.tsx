import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { IBM_Plex_Sans_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { MotionRoot, motionBootScript } from "@/components/motion";
import { AnnouncementBanner } from "@/components/announcement-banner";
import { bannerAnnouncement } from "@/lib/data";
import { dirOf, getDictionary, isLocale, LOCALES } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import "../globals.css";

const latin = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-latin", display: "swap" });
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
});

// Every page reads the database or the session cookie per request.
export const dynamic = "force-dynamic";
export const dynamicParams = true;
void LOCALES;

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    metadataBase: new URL(SITE_URL),
    manifest: "/manifest.webmanifest",
    title: { default: `${t.brand.name} — ${t.brand.positioning}`, template: `%s · ${t.brand.name}` },
    description: t.home.heroBody,
    alternates: { languages: { en: "/en", ar: "/ar" } },
    twitter: { card: "summary_large_image" },
    openGraph: { siteName: "Mixlat", locale: lang === "ar" ? "ar_IQ" : "en_US", type: "website" },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const banner = bannerAnnouncement();
  return (
    <html lang={lang} dir={dirOf(lang)} suppressHydrationWarning className={`${latin.variable} ${plexArabic.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <Script id="motion-boot" strategy="beforeInteractive">{motionBootScript}</Script>
        <MotionRoot />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-base focus:top-base focus:z-50 focus:rounded-md focus:bg-surface focus:p-sm">
          Skip to content
        </a>
        <SiteHeader lang={lang} />
        {banner && (
          <AnnouncementBanner id={banner.id} title={(lang === "ar" ? banner.title_ar : null) ?? banner.title_en} href={`/${lang}/news#a${banner.id}`} more={t.announce.readMore} dismiss={t.announce.dismiss} />
        )}
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">{children}</main>
        <SiteFooter lang={lang} />
      </body>
    </html>
  );
}
