import React from 'react';

interface BackerItem {
  name: string;
  style: React.CSSProperties;
}

// Technologies sUSD actually runs on. These are not investors or partners.
const ITEM_STYLE: React.CSSProperties = {
  fontWeight: 600,
  letterSpacing: '-0.01em',
  fontSize: '16px',
};

const BACKERS: BackerItem[] = [
  'Robinhood Chain',
  'Ethereum',
  'Arbitrum Orbit',
  'USDG',
  'ERC-20',
  'Solidity',
].map((name) => ({ name, style: ITEM_STYLE }));

export function BackedBySection() {
  return (
    <section id="ecosystem" className="bg-[#F5F5F5] px-6 py-4">
      <div className="max-w-[88rem] mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 items-center">
        <p className="text-black/70 text-base leading-relaxed md:col-span-1">
          Built on open,
          <br />
          verifiable infrastructure.
        </p>

        <div className="md:col-span-3 overflow-hidden">
          <style>{`
            @keyframes backers-marquee {
              0% {
                transform: translateX(0);
              }
              100% {
                transform: translateX(-50%);
              }
            }
            .backers-track {
              display: flex;
              width: max-content;
              animation: backers-marquee 30s linear infinite;
            }
          `}</style>
          <div className="backers-track" aria-label="Infrastructure">
            {[0, 1].map((loopIndex) => (
              <div key={loopIndex} className="flex items-center" aria-hidden={loopIndex === 1}>
                {BACKERS.map((backer) => (
                  <span
                    key={`${loopIndex}-${backer.name}`}
                    className="mx-10 shrink-0 text-black/50 whitespace-nowrap select-none"
                    style={backer.style}
                  >
                    {backer.name}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
