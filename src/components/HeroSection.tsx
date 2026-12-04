import React from 'react';
import { ContractAddress } from './ContractAddress';
import { ArrowRight } from 'lucide-react';
import type { ModalView } from './Navbar';
import { LogoAnimation } from './LogoAnimation';
import { APP_URL } from '../lib/appUrl';

interface HeroSectionProps {
  onOpenModal: (view: ModalView) => void;
}

interface BrandItem {
  name: string;
  style: React.CSSProperties;
}

const FACT_STYLE: React.CSSProperties = {
  fontWeight: 600,
  letterSpacing: '-0.01em',
  fontSize: '14px',
};

const HERO_BRANDS: BrandItem[] = [
  'USDC-backed 1:1',
  'Redeem any time',
  'No protocol fees',
  '~100 ms blocks',
  'Non-custodial',
  'Open source',
].map((name) => ({ name, style: FACT_STYLE }));

export function HeroSection({ onOpenModal }: HeroSectionProps) {
  return (
    <section id="top" className="flex-1 px-6 pt-20 pb-6 flex items-end">
      <div
        className="relative w-full max-w-[88rem] mx-auto rounded-2xl overflow-hidden bg-gradient-to-b from-[#E9E8EE] via-[#E2E0EB] to-[#D6D2E6]"
        style={{ height: 'min(calc(100vh - 96px), 760px)' }}
      >
        {/* Soft lavender mist + floral glow replacing the old video background */}
        <div
          className="absolute inset-0 pointer-events-none"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(ellipse 70% 45% at 70% 30%, rgba(255,255,255,0.55) 0%, transparent 70%), radial-gradient(ellipse 60% 22% at 20% 102%, rgba(140,120,200,0.55) 0%, transparent 70%), radial-gradient(ellipse 55% 20% at 85% 104%, rgba(150,128,210,0.6) 0%, transparent 70%), radial-gradient(ellipse 40% 14% at 55% 100%, rgba(235,230,245,0.7) 0%, transparent 70%)',
          }}
        />
        <LogoAnimation variant="hero" />

        <div className="relative z-10 flex flex-col items-start justify-start h-full p-8 sm:p-12 pt-20 sm:pt-28 lg:pt-36">
          <h1
            className="text-black text-5xl md:text-6xl font-medium leading-tight max-w-xl mb-4"
            style={{ letterSpacing: '-0.04em' }}
          >
            Your Dollar,
            <br />
            On Elysium
          </h1>

          <p
            className="text-black/70 text-base md:text-lg max-w-md mb-8 leading-relaxed"
            style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}
          >
            A USDC-backed digital dollar on Kinetiq’s Elysium L2. Deposit USDC,
            get sUSD 1:1, and redeem back to USDC whenever you want.
          </p>

          <a
            href={APP_URL}
            className="inline-flex items-center gap-3 bg-black text-white text-base md:text-lg font-medium pl-8 pr-2 py-2 rounded-full hover:bg-gray-800 transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          >
            <span>Open app</span>
            <span className="bg-white rounded-full p-2 flex items-center justify-center">
              <ArrowRight className="w-5 h-5 text-black" aria-hidden="true" />
            </span>
          </a>

          <div className="mt-5 w-full max-w-full">
            <ContractAddress />
          </div>

          <div className="mt-10 md:mt-12 lg:mt-16 w-full max-w-md overflow-hidden">
            <style>{`
              @keyframes marquee {
                0% {
                  transform: translateX(0);
                }
                100% {
                  transform: translateX(-50%);
                }
              }
              .marquee-track {
                display: flex;
                width: max-content;
                animation: marquee 22s linear infinite;
              }
            `}</style>
            <div className="marquee-track" aria-label="Key facts">
              {[0, 1].map((loopIndex) => (
                <div key={loopIndex} className="flex items-center" aria-hidden={loopIndex === 1}>
                  {HERO_BRANDS.map((brand) => (
                    <span
                      key={`${loopIndex}-${brand.name}`}
                      className="mx-7 shrink-0 text-black/60 whitespace-nowrap select-none"
                      style={brand.style}
                    >
                      {brand.name}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
