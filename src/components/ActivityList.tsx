import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { Activity } from '../lib/activity';
import { explorerTx, formatUnits, STAKE_TIERS } from '../lib/elysiumRpc';

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function timeAgo(ts?: number): string {
  if (!ts) return '';
  const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ts * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const META: Record<Activity['kind'], { label: string; sign: '+' | '−' | ''; unit: 'sUSD' | 'USDG'; tone: string }> = {
  deposit: { label: 'Deposited', sign: '+', unit: 'sUSD', tone: 'bg-emerald-100 text-emerald-800' },
  redeem: { label: 'Redeemed', sign: '−', unit: 'sUSD', tone: 'bg-sky-100 text-sky-800' },
  send: { label: 'Sent', sign: '−', unit: 'sUSD', tone: 'bg-black/5 text-black/70' },
  receive: { label: 'Received', sign: '+', unit: 'sUSD', tone: 'bg-emerald-100 text-emerald-800' },
  stake: { label: 'Staked', sign: '', unit: 'sUSD', tone: 'bg-violet-100 text-violet-800' },
  claim: { label: 'Claimed', sign: '+', unit: 'USDG', tone: 'bg-emerald-100 text-emerald-800' },
  withdraw: { label: 'Withdrew', sign: '+', unit: 'sUSD', tone: 'bg-black/5 text-black/70' },
};

export function ActivityList({
  items,
  decimals,
  showAccount = false,
  empty = 'No activity yet.',
}: {
  items: Activity[];
  decimals: number;
  showAccount?: boolean;
  empty?: string;
}) {
  if (!items.length) return <p className="text-sm text-black/55 py-2">{empty}</p>;
  return (
    <ul className="divide-y divide-black/10">
      {items.map((a) => {
        const m = META[a.kind];
        const detail =
          a.kind === 'stake' && a.tier !== undefined
            ? `${STAKE_TIERS[a.tier]?.label ?? ''}${a.reward !== undefined ? ` · earns ${formatUnits(a.reward, decimals, 2)} USDG` : ''}`
            : a.counterparty
            ? `${a.kind === 'send' ? 'to' : 'from'} ${short(a.counterparty)}`
            : a.kind === 'deposit'
            ? 'USDG → sUSD'
            : a.kind === 'redeem'
            ? 'sUSD → USDG'
            : '';
        return (
          <li key={`${a.hash}-${a.logIndex}`} className="flex items-center gap-3 py-3 min-w-0">
            <span className={`shrink-0 text-[11px] font-medium rounded-full px-2.5 py-1 ${m.tone}`}>{m.label}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium tabular-nums truncate">
                {m.sign}
                {formatUnits(a.amount, decimals, 2)} {m.unit}
              </p>
              <p className="text-xs text-black/50 truncate">
                {[showAccount ? short(a.account) : '', detail, timeAgo(a.timestamp)].filter(Boolean).join(' · ')}
              </p>
            </div>
            <a
              href={explorerTx(a.hash)}
              target="_blank"
              rel="noreferrer"
              aria-label="View transaction"
              className="shrink-0 w-9 h-9 rounded-full hover:bg-black/5 flex items-center justify-center text-black/55 hover:text-black"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
