import React from 'react';
import { ArrowRight } from 'lucide-react';
import { LavenderField } from './LavenderField';
import { routeHref } from '../lib/appUrl';
import type { ModalView } from './Navbar';

interface InfoSectionProps {
  onOpenModal: (view: ModalView) => void;
}

export function InfoSection({ onOpenModal }: InfoSectionProps) {
  return (
    <section id="network" className="bg-[#F5F5F5] px-6 py-24">
      <div className="max-w-[88rem] mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-16 items-start">
          <div>
            <h2
              className="text-black text-4xl md:text-5xl font-medium leading-tight mb-8"
              style={{ letterSpacing: '-0.03em' }}
            >
              Meet sUSD
            </h2>

            <a
              href={routeHref('how')}
              className="inline-flex items-center gap-3 bg-black text-white text-base font-medium pl-8 pr-2 py-2 rounded-full hover:bg-gray-800 transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
            >
              <span>Discover it</span>
              <span className="bg-white rounded-full p-2 flex items-center justify-center">
                <ArrowRight className="w-5 h-5 text-black" aria-hidden="true" />
              </span>
            </a>
          </div>

          <p className="text-black/70 text-2xl md:text-3xl leading-relaxed">
            sUSD is a dollar token on Kinetiq’s Elysium network, backed 1:1
            by USDC held in a public smart contract that anyone can verify
          </p>
        </div>

        <div
          id="rewards"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div
            className="relative sm:col-span-2 lg:col-span-2 rounded-2xl overflow-hidden bg-gradient-to-br from-[#E4E1F2] via-[#D6D1EC] to-[#C9C2E6]"
          >
            <LavenderField />
            <div className="relative z-10 p-7 min-h-80 h-full flex flex-col justify-between">
              <h3
                className="text-black text-2xl font-medium leading-snug"
                style={{ letterSpacing: '-0.02em' }}
              >
                Backed 1:1 by USDC
              </h3>
              <p className="text-black/70 text-base max-w-[58%] sm:max-w-xs">
                Every sUSD is minted only against USDC deposited in the
                contract, and the balance is public on the Elysium explorer
              </p>
            </div>
          </div>

          <div className="bg-[#2B2644] rounded-2xl p-7 min-h-80 flex flex-col justify-between">
            <h3
              className="text-white text-2xl font-medium leading-snug"
              style={{ letterSpacing: '-0.02em' }}
            >
              Always fluid,
              <br />
              always pegged
            </h3>
            <p className="text-white/60 text-base">
              Redeem sUSD for USDC whenever you want. No lockups, no waiting,
              and redemptions can’t be paused
            </p>
          </div>

          <div className="bg-[#2B2644] rounded-2xl p-7 min-h-80 flex flex-col justify-between">
            <h3
              className="text-white text-2xl font-medium leading-snug"
              style={{ letterSpacing: '-0.02em' }}
            >
              No fees,
              <br />
              no middleman
            </h3>
            <p className="text-white/60 text-base">
              Deposits and redemptions run straight from your wallet to the
              contract. You only pay HYPE gas
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
