import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { ModalView } from './Navbar';
import { routeHref } from '../lib/appUrl';

interface UseCasesSectionProps {
  onOpenModal: (view: ModalView) => void;
}

export function UseCasesSection({ onOpenModal }: UseCasesSectionProps) {
  return (
    <section id="use-cases" className="bg-[#F5F5F5] px-6 py-24">
      <div className="max-w-[88rem] mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <div className="md:pr-12 md:pt-2">
          <p className="text-black/60 text-sm mb-2">sUSD in Practice</p>
          <h2
            className="text-black text-5xl md:text-6xl font-medium leading-none mb-6"
            style={{ letterSpacing: '-0.04em' }}
          >
            Use modes
          </h2>
          <p className="text-black/60 text-base leading-relaxed max-w-sm">
            sUSD powers a wide range of modes on Robinhood Chain for builders,
            companies and treasuries that want a simple, verifiable dollar
            token with fast settlement
          </p>
        </div>

        <div className="relative rounded-3xl overflow-hidden min-h-[720px] bg-gradient-to-br from-[#ECE9F0] via-[#E2DFEA] to-[#D8D4E2]">
          <video
            autoPlay
            muted
            loop
            playsInline
            className="object-cover absolute inset-0 w-full h-full pointer-events-none"
            src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260423_183428_ab5e672a-f608-4dcb-b319-f3e040f02e2d.mp4"
          />

          <div className="relative z-10 p-10 md:p-12">
            <h3
              className="text-black text-4xl md:text-5xl font-medium leading-tight mb-5"
              style={{ letterSpacing: '-0.03em' }}
            >
              Commerce
            </h3>
            <p className="text-black/70 text-base max-w-md mb-8">
              Accept and pay out sUSD, a USDG-backed dollar token with
              fast Robinhood Chain settlement and redemption to USDG at any time.
            </p>
            <a
              href={routeHref('commerce')}
              className="group inline-flex items-center gap-3 text-black text-base font-medium cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-full"
            >
              <span className="w-9 h-9 rounded-full bg-white/80 backdrop-blur flex items-center justify-center group-hover:bg-white transition-colors duration-200">
                <ArrowRight className="w-4 h-4 text-black" aria-hidden="true" />
              </span>
              <span>Know more</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
