import React, { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { explorerAddress } from '../lib/elysiumRpc';

/** Official SLVR token contract on Elysium (chain 99901). */
export const SLVR_CA = '0x12F030751CEC32d057c8672CB49Fb3E45a6099F7';

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function ContractAddress({ variant = 'hero' }: { variant?: 'hero' | 'footer' }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SLVR_CA);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  if (variant === 'footer') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className="text-black/45">SLVR CA</span>
        <button
          type="button"
          onClick={copy}
          title="Copy SLVR contract address"
          className="inline-flex items-center gap-1 font-mono text-black/70 hover:text-black transition-colors"
        >
          {short(SLVR_CA)}
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <a href={explorerAddress(SLVR_CA)} target="_blank" rel="noreferrer" aria-label="View SLVR on the Elysium explorer" className="text-black/45 hover:text-black">
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </span>
    );
  }

  return (
    <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-white/70 backdrop-blur border border-black/10 pl-3.5 sm:pl-4 pr-1 sm:pr-1.5 py-1.5 text-xs sm:text-sm">
      <span className="font-medium text-black shrink-0">SLVR CA</span>
      <span className="font-mono text-black/65 whitespace-nowrap">
        <span className="hidden sm:inline">{SLVR_CA}</span>
        <span className="sm:hidden">{short(SLVR_CA)}</span>
      </span>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-black text-white px-2.5 sm:px-3 py-1.5 text-xs font-medium hover:bg-gray-800 transition-colors"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
      <a
        href={explorerAddress(SLVR_CA)}
        target="_blank"
        rel="noreferrer"
        aria-label="View SLVR on the Elysium explorer"
        className="shrink-0 p-1.5 rounded-full text-black/50 hover:text-black hover:bg-black/5"
      >
        <ExternalLink className="w-4 h-4" />
      </a>
    </div>
  );
}
