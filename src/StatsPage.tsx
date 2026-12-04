import React, { useCallback, useEffect, useState } from 'react';
import { SLVR_CA } from './components/ContractAddress';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { PageShell, PageTitle } from './AppPage';
import { fetchGlobalActivity, type GlobalActivity } from './lib/activity';
import { ActivityList } from './components/ActivityList';
import {
  ELYSIUM_MAINNET,
  explorerAddress,
  fetchStakingState,
  fetchVaultState,
  formatUnits,
  isSolvDeployed,
  isStakingDeployed,
  type StakingState,
  type VaultState,
} from './lib/elysiumRpc';

const pct = (num: bigint, den: bigint, digits = 1) =>
  den === 0n ? '—' : `${(Number((num * 10_000n) / den) / 100).toFixed(digits)}%`;

export default function StatsPage() {
  const [vault, setVault] = useState<VaultState | null>(null);
  const [staking, setStaking] = useState<StakingState | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [global, setGlobal] = useState<GlobalActivity | null>(null);
  const [globalError, setGlobalError] = useState('');

  const load = useCallback(async () => {
    if (!isSolvDeployed()) return;
    setLoading(true);
    setError('');
    try {
      const [v, st] = await Promise.all([
        fetchVaultState(),
        isStakingDeployed() ? fetchStakingState(null) : Promise.resolve(null),
      ]);
      setVault(v);
      setStaking(st);
      fetchGlobalActivity()
        .then((g) => {
          setGlobal(g);
          setGlobalError('');
        })
        .catch((err) => setGlobalError((err as Error)?.message || 'Could not load activity.'));
    } catch (err) {
      setError((err as Error)?.message || 'Could not load on-chain data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const d = vault?.usdcDecimals ?? 6;
  const fmt = (v: bigint | undefined, digits = 2) => (v === undefined ? '—' : formatUnits(v, d, digits));

  const tiles: { label: string; value: string; unit?: string; note?: string; accent?: boolean }[] = [
    { label: 'USDC held (TVL)', value: fmt(vault?.totalAssets), unit: 'USDC', accent: true },
    { label: 'sUSD supply', value: fmt(vault?.totalSupply), unit: 'sUSD' },
    {
      label: 'Backing ratio',
      value: vault ? pct(vault.totalAssets, vault.totalSupply) : '—',
      note: vault ? (vault.totalAssets >= vault.totalSupply ? 'Fully backed' : 'Below 100%') : undefined,
    },
    {
      label: 'sUSD staked',
      value: staking ? fmt(staking.totalStaked) : '—',
      unit: staking ? 'sUSD' : undefined,
      note: staking && vault ? `${pct(staking.totalStaked, vault.totalSupply)} of supply` : isStakingDeployed() ? undefined : 'Staking opens soon',
    },
    {
      label: 'Stakers',
      value: global ? global.stakers.toLocaleString('en-US') : isStakingDeployed() ? '…' : '—',
      note: global ? `${global.activeStakes.toLocaleString('en-US')} active stake${global.activeStakes === 1 ? '' : 's'}` : undefined,
    },
    {
      label: 'Rewards reserved for stakers',
      value: staking ? fmt(staking.totalRewardDebt) : '—',
      unit: staking ? 'USDC' : undefined,
      note: staking ? 'Owed to current stakers, held in the contract' : undefined,
    },
    {
      label: 'Reward pool for new stakes',
      value: staking ? fmt(staking.availableRewards) : '—',
      unit: staking ? 'USDC' : undefined,
      note: staking ? (staking.stakingPaused ? 'New stakes paused' : 'Unreserved USDC') : undefined,
    },
  ];

  return (
    <PageShell active="stats">
      <div className="max-w-5xl mx-auto">
        <PageTitle title="SOLVER stats" lead="Live numbers read straight from the contracts on Elysium. Nothing here is self-reported." />

        {!isSolvDeployed() ? (
          <p className="rounded-2xl bg-white border border-black/10 p-6 text-black/65">The sUSD contract is not live yet.</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 mb-4">
              <p className="text-sm text-black/55">
                {loading ? 'Loading…' : vault?.depositsPaused ? 'Deposits paused' : ''}
              </p>
              <button
                type="button"
                onClick={load}
                disabled={loading}
                className="inline-flex items-center gap-2 text-sm font-medium bg-white border border-black/10 rounded-full px-4 py-2 hover:border-black/25 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>

            {error && (
              <p className="text-sm text-red-700 bg-red-50 rounded-xl px-4 py-3 mb-4" role="alert">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {tiles.map((t) => (
                <div
                  key={t.label}
                  className={`rounded-2xl p-6 min-w-0 ${t.accent ? 'bg-[#2B2644] text-white sm:col-span-2' : 'bg-white border border-black/10'}`}
                >
                  <p className={`text-sm ${t.accent ? 'text-white/65' : 'text-black/55'}`}>{t.label}</p>
                  <p className="text-3xl font-medium tabular-nums mt-1 break-all" style={{ letterSpacing: '-0.02em' }}>
                    {t.value}
                    {t.unit && t.value !== '—' && (
                      <span className={`text-base ml-1.5 ${t.accent ? 'text-white/60' : 'text-black/45'}`}>{t.unit}</span>
                    )}
                  </p>
                  {t.note && <p className={`text-xs mt-1.5 ${t.accent ? 'text-white/55' : 'text-black/50'}`}>{t.note}</p>}
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-white border border-black/10 p-6 mb-4">
              <p className="font-medium mb-1">Recent activity</p>
              <p className="text-xs text-black/55 mb-2">Latest deposits, redemptions, stakes and withdrawals from everyone.</p>
              {globalError ? (
                <p className="text-sm text-red-700 py-2">{globalError}</p>
              ) : global ? (
                <ActivityList items={global.recent} decimals={d} showAccount empty="No activity yet." />
              ) : (
                <p className="text-sm text-black/55 py-2">Loading…</p>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-black/10 p-6 text-sm">
              <p className="font-medium mb-3">Contracts</p>
              <ul className="space-y-2">
                {[
                  ['sUSD (on-chain name “USD Solv”)', ELYSIUM_MAINNET.solvContract],
                  ...(isStakingDeployed() ? [['sUSD staking', ELYSIUM_MAINNET.stakingContract]] : []),
                  ['SLVR token', SLVR_CA],
                  ['USDC (backing asset)', ELYSIUM_MAINNET.usdcAddress],
                ].map(([label, addr]) => (
                  <li key={label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <span className="text-black/60">{label}</span>
                    <a href={explorerAddress(addr)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium break-all hover:text-black/70">
                      {addr} <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
