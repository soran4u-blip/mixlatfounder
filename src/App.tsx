/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { EcosystemProvider, useEcosystem } from "./context/EcosystemContext";
import { SiteFooter, SiteHeader } from "./components/SiteChrome";
import { DirectoryView, HomeView } from "./components/HomeAndDirectoryViews";
import {
  AboutView,
  EventsView,
  OpportunitiesView,
  PartnersView,
  WorkspaceView,
} from "./components/EventsOppsPartnersWorkspaceViews";
import { ProgramsView } from "./components/ProgramsView";
import {
  EventDetailModal,
  OpportunityDetailModal,
  StartupDetailModal,
  SubmitOpportunityModal,
} from "./components/DetailModals";
import { TOLAN_EASE } from "./components/TolansMotion";
import { getDict } from "./data/i18n";
import type { EventItem, Opportunity, Startup } from "./types/mixlat";

/** Removes a deep-link parameter (?startup=, ?event=, ?opp=) once its dialog closes, so shared links stay clean. */
function clearParam(key: string) {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(key)) return;
  url.searchParams.delete(key);
  window.history.replaceState({}, "", url.toString());
}

function MixlatShell() {
  const { activeTab, startups, events, opportunities, lang } = useEcosystem();
  const ui = getDict(lang).ui;
  const reduced = useReducedMotion();

  const [selectedStartup, setSelectedStartup] = useState<Startup | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [submitOppOpen, setSubmitOppOpen] = useState(false);

  // Support deep-link URLs like ?startup=tigris-pay or ?event=connect-baghdad-jan
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sSlug = params.get("startup");
    const eSlug = params.get("event");
    const oId = params.get("opp");
    if (sSlug) {
      const found = startups.find((s) => s.slug === sSlug);
      if (found) setSelectedStartup(found);
    }
    if (eSlug) {
      const found = events.find((e) => e.slug === eSlug);
      if (found) setSelectedEvent(found);
    }
    if (oId) {
      const found = opportunities.find((o) => o.id === oId);
      if (found) setSelectedOpp(found);
    }
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-cream text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-cream"
      >
        {ui.skip}
      </a>

      <SiteHeader />

      <main id="main" tabIndex={-1} className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: TOLAN_EASE }}
          >
            {activeTab === "home" && (
              <HomeView
                onSelectStartup={setSelectedStartup}
                onSelectEvent={setSelectedEvent}
                onSelectOpportunity={setSelectedOpp}
              />
            )}
            {activeTab === "startups" && (
              <DirectoryView onSelectStartup={setSelectedStartup} />
            )}
            {activeTab === "events" && (
              <EventsView onSelectEvent={setSelectedEvent} />
            )}
            {activeTab === "opportunities" && (
              <OpportunitiesView
                onSelectOpportunity={setSelectedOpp}
                onOpenSubmitModal={() => setSubmitOppOpen(true)}
              />
            )}
            {activeTab === "programs" && <ProgramsView />}
            {activeTab === "partners" && <PartnersView />}
            {activeTab === "about" && <AboutView />}
            {activeTab === "workspace" && (
              <WorkspaceView onSelectStartup={setSelectedStartup} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <SiteFooter />

      <StartupDetailModal
        startup={selectedStartup}
        onClose={() => { setSelectedStartup(null); clearParam("startup"); }}
      />
      <EventDetailModal
        event={selectedEvent}
        onClose={() => { setSelectedEvent(null); clearParam("event"); }}
      />
      <OpportunityDetailModal
        opportunity={selectedOpp}
        onClose={() => { setSelectedOpp(null); clearParam("opp"); }}
      />
      <SubmitOpportunityModal
        open={submitOppOpen}
        onClose={() => setSubmitOppOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <EcosystemProvider>
        <MixlatShell />
      </EcosystemProvider>
    </MotionConfig>
  );
}
