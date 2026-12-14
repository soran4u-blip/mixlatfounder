import React, { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import type { RouteTab } from "../types/mixlat";

export function SiteHeader() {
  const { lang, activeTab, setActiveTab, toggleLang } = useEcosystem();
  const t = getDict(lang);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navItems: { key: RouteTab; label: string }[] = [
    { key: "startups", label: t.nav.startups },
    { key: "events", label: t.nav.events },
    { key: "opportunities", label: t.nav.opportunities },
    { key: "programs", label: t.nav.programs },
    { key: "partners", label: t.nav.partners },
  ];

  const navigate = (tab: RouteTab) => {
    setActiveTab(tab);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? "border-b border-outline bg-cream/95 backdrop-blur-md"
          : "border-b border-transparent bg-cream/85 backdrop-blur-sm"
      }`}
    >
      {/* Strictly 3 zones per Top Bar Contract: Wordmark — 5 Nav Links — 1 Primary Action */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-8">
        <button
          type="button"
          onClick={() => navigate("home")}
          className="text-2xl font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          aria-label={t.brand.name}
        >
          {t.brand.name}
          <span className="text-coral">.</span>
        </button>

        <nav
          aria-label={t.ui.mainNav}
          className="hidden items-center gap-6 md:flex"
        >
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.key)}
                className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? "text-ink underline decoration-coral decoration-2 underline-offset-8"
                    : "text-ink-muted hover:text-ink hover:underline hover:underline-offset-8"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            className="hidden min-h-10 items-center px-3 text-sm font-medium text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0 md:inline-flex"
          >
            {t.nav.switchLang}
          </button>
          <button
            type="button"
            onClick={() => navigate("workspace")}
            className="hidden min-h-10 items-center justify-center rounded-full bg-ink px-5 py-2 text-xs font-semibold text-cream transition-colors duration-150 hover:bg-ink-muted whitespace-nowrap shrink-0 md:inline-flex"
          >
            {t.nav.workspace}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex size-11 items-center justify-center rounded-full border border-outline bg-surface text-ink md:hidden"
            aria-label={t.ui.menu}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-outline bg-surface px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.key)}
                className={`rounded-xl px-4 py-3 text-start text-sm font-medium ${
                  activeTab === item.key ? "bg-panel text-ink font-semibold" : "text-ink-muted"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate("about")}
              className={`rounded-xl px-4 py-3 text-start text-sm font-medium ${
                activeTab === "about" ? "bg-panel text-ink font-semibold" : "text-ink-muted"
              }`}
            >
              {t.nav.about}
            </button>
            <button
              type="button"
              onClick={() => navigate("workspace")}
              className="mt-1 rounded-full bg-ink px-5 py-3 text-center text-sm font-semibold text-cream"
            >
              {t.nav.workspace}
            </button>
            <button
              type="button"
              onClick={() => {
                toggleLang();
                setMobileOpen(false);
              }}
              className="rounded-full border border-outline px-5 py-2.5 text-center text-sm font-medium text-ink"
            >
              {t.nav.switchLang}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { lang, setActiveTab, toggleLang } = useEcosystem();
  const t = getDict(lang);

  const links: { key: RouteTab; label: string }[] = [
    { key: "startups", label: t.nav.startups },
    { key: "events", label: t.nav.events },
    { key: "opportunities", label: t.nav.opportunities },
    { key: "programs", label: t.nav.programs },
    { key: "partners", label: t.nav.partners },
    { key: "about", label: t.nav.about },
    { key: "workspace", label: t.nav.workspace },
  ];

  return (
    <footer className="mt-24 border-t border-outline bg-cream">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-14 text-center sm:px-8">
        <button
          type="button"
          onClick={() => {
            setActiveTab("home");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="text-3xl font-bold tracking-tight text-ink"
        >
          {t.brand.name}
          <span className="text-coral">.</span>
        </button>
        <p className="text-sm font-medium text-ink-muted">{t.brand.tagline}</p>
        <nav aria-label={t.ui.footerNav} className="flex flex-wrap justify-center gap-x-7 gap-y-2">
          {links.map((l) => (
            <button
              key={l.key}
              type="button"
              onClick={() => {
                setActiveTab(l.key);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="text-sm font-medium text-ink-muted transition-colors hover:text-ink hover:underline"
            >
              {l.label}
            </button>
          ))}
          <button
            type="button"
            onClick={toggleLang}
            className="text-sm font-semibold text-coral-text hover:underline"
          >
            {t.nav.switchLang}
          </button>
        </nav>
        <p className="text-xs text-ink-subtle">
          © {new Date().getFullYear()} Mixlat · {t.footer.rights}
        </p>
        <p className="text-xs text-ink-subtle">{t.footer.charter}</p>
      </div>
    </footer>
  );
}
