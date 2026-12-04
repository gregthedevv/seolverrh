/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import AppPage, { CommercePage, HowItWorksPage, StakePage } from './AppPage';
import { currentRoute } from './lib/appUrl';
import StatsPage from './StatsPage';
import OwnerPage from './OwnerPage';
import { EcosystemPage, FeaturesPage } from './InfoPages';
import { Navbar, type ModalView } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { InfoSection } from './components/InfoSection';
import { BackedBySection } from './components/BackedBySection';
import { UseCasesSection } from './components/UseCasesSection';
import { Footer } from './components/Footer';
import { ActionModal } from './components/ActionModal';

export default function App() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const sync = () => {
      const next = currentRoute();
      setRoute((prev) => {
        if (prev !== next) window.scrollTo(0, 0);
        return next;
      });
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);
  useEffect(() => {
    const titles: Record<string, string> = {
      site: 'SOLVER — sUSD on Robinhood Chain',
      app: 'App · SOLVER',
      stake: 'Stake · SOLVER',
      stats: 'Stats · SOLVER',
      owner: 'Owner · SOLVER',
      features: 'Features · SOLVER',
      ecosystem: 'Ecosystem · SOLVER',
      how: 'How it works · SOLVER',
      commerce: 'For apps · SOLVER',
    };
    document.title = titles[route] ?? titles.site;
  }, [route]);

  if (route === 'app') return <AppPage />;
  if (route === 'stake') return <StakePage />;
  if (route === 'stats') return <StatsPage />;
  if (route === 'owner') return <OwnerPage />;
  if (route === 'features') return <FeaturesPage />;
  if (route === 'ecosystem') return <EcosystemPage />;
  if (route === 'how') return <HowItWorksPage />;
  if (route === 'commerce') return <CommercePage />;
  return <Site />;
}

function Site() {
  const [modalView, setModalView] = useState<ModalView>(null);

  return (
    <div className="flex flex-col bg-[#F5F5F5] min-h-screen">
      <div className="relative h-screen max-h-[860px] flex flex-col overflow-hidden">
        <Navbar onOpenModal={setModalView} />
        <HeroSection onOpenModal={setModalView} />
      </div>

      <InfoSection onOpenModal={setModalView} />
      <BackedBySection />
      <UseCasesSection onOpenModal={setModalView} />
      <Footer onOpenModal={setModalView} />

      <ActionModal
        view={modalView}
        onClose={() => setModalView(null)}
        onSwitchView={setModalView}
      />
    </div>
  );
}
