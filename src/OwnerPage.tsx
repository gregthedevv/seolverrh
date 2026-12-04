import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import { PageShell, PageTitle } from './AppPage';
import {
  ELYSIUM_MAINNET,
  encode,
  ethCall,
  explorerTx,
  fetchOwner,
  fetchStakingState,
  fetchVaultState,
  formatUnits,
  getInjectedProvider,
  isSolvDeployed,
  isStakingDeployed,
  parseUnits,
  type StakingState,
  type VaultState,
  waitForReceipt,
} from './lib/elysiumRpc';

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export default function OwnerPage() {
  const [account, setAccount] = useState<string | null>(null);
  const [vault, setVault] = useState<VaultState | null>(null);
  const [staking, setStaking] = useState<StakingState | null>(null);
  const [owners, setOwners] = useState<{ vault: string | null; staking: string | null }>({ vault: null, staking: null });
  const [walletUsdc, setWalletUsdc] = useState<bigint | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [fundAmt, setFundAmt] = useState('');
  const [withdrawAmt, setWithdrawAmt] = useState('');

  const d = vault?.usdcDecimals ?? 6;
  const vaultOwner = same(account, owners.vault);
  const stakingOwner = same(account, owners.staking);

  const load = useCallback(async () => {
    if (!isSolvDeployed()) return;
    setLoading(true);
    try {
      const [v, vo, st, so] = await Promise.all([
        fetchVaultState(),
        fetchOwner(ELYSIUM_MAINNET.solvContract),
        isStakingDeployed() ? fetchStakingState(null) : Promise.resolve(null),
        isStakingDeployed() ? fetchOwner(ELYSIUM_MAINNET.stakingContract) : Promise.resolve(null),
      ]);
      setVault(v);
      setStaking(st);
      setOwners({ vault: vo, staking: so });
      if (account) setWalletUsdc(await ethCall(ELYSIUM_MAINNET.usdcAddress, encode.balanceOf(account)));
    } catch (err) {
      setError((err as Error)?.message || 'Could not load contract state.');
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => {
    load();
  }, [load]);

  const connect = async () => {
    setError('');
    const eth = getInjectedProvider();
    if (!eth) return setError('No browser wallet found.');
    try {
      const accs = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
      if ((await eth.request({ method: 'eth_chainId' })) !== ELYSIUM_MAINNET.chainIdHex) {
        await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: ELYSIUM_MAINNET.chainIdHex }] });
      }
      setAccount(accs[0] ?? null);
    } catch (err) {
      setError((err as { code?: number })?.code === 4001 ? 'Rejected in wallet.' : (err as Error).message);
    }
  };

  const send = async (to: string, data: string, label: string) => {
    const eth = getInjectedProvider();
    if (!eth || !account) throw new Error('Connect the owner wallet first.');
    if ((await eth.request({ method: 'eth_chainId' })) !== ELYSIUM_MAINNET.chainIdHex) throw new Error('Switch your wallet to Robinhood Chain.');
    setBusy(`${label}: confirm in wallet…`);
    const hash = (await eth.request({ method: 'eth_sendTransaction', params: [{ from: account, to, data }] })) as string;
    setLastTx(hash);
    setBusy(`${label}: waiting for confirmation…`);
    await waitForReceipt(hash);
  };

  const run = async (fn: () => Promise<string>) => {
    setError('');
    setNotice('');
    try {
      setNotice(await fn());
      await load();
    } catch (err) {
      setError((err as { code?: number })?.code === 4001 ? 'Rejected in wallet.' : (err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const toggleDeposits = () =>
    run(async () => {
      const next = !vault?.depositsPaused;
      await send(ELYSIUM_MAINNET.solvContract, encode.setDepositsPaused(next), next ? 'Pause deposits' : 'Resume deposits');
      return next ? 'Deposits paused. Redemptions still work.' : 'Deposits resumed.';
    });

  const toggleStaking = () =>
    run(async () => {
      const next = !staking?.stakingPaused;
      await send(ELYSIUM_MAINNET.stakingContract, encode.setStakingPaused(next), next ? 'Pause new stakes' : 'Resume new stakes');
      return next ? 'New stakes paused. Claims and withdrawals still work.' : 'New stakes resumed.';
    });

  const fund = () =>
    run(async () => {
      const amt = parseUnits(fundAmt, d);
      if (walletUsdc !== null && amt > walletUsdc) throw new Error('Not enough USDG in this wallet.');
      const st = ELYSIUM_MAINNET.stakingContract;
      const allowance = await ethCall(ELYSIUM_MAINNET.usdcAddress, encode.allowance(account!, st));
      if (allowance < amt) await send(ELYSIUM_MAINNET.usdcAddress, encode.approve(st, amt), 'Step 1/2 · Approve USDG');
      await send(st, encode.fundRewards(amt), allowance < amt ? 'Step 2/2 · Fund pool' : 'Fund pool');
      setFundAmt('');
      return `Added ${formatUnits(amt, d)} USDG to the reward pool.`;
    });

  const withdraw = () =>
    run(async () => {
      const amt = parseUnits(withdrawAmt, d);
      if (staking && amt > staking.availableRewards) throw new Error('That is more than the unreserved pool.');
      await send(ELYSIUM_MAINNET.stakingContract, encode.withdrawUnreserved(account!, amt), 'Withdraw unreserved');
      setWithdrawAmt('');
      return `Withdrew ${formatUnits(amt, d)} USDG of unreserved rewards to your wallet.`;
    });

  const Stat = ({ label, value }: { label: string; value: string }) => (
    <div className="rounded-xl bg-[#F5F5F5] px-3.5 py-3">
      <p className="text-xs text-black/55">{label}</p>
      <p className="text-base font-medium tabular-nums break-all">{value}</p>
    </div>
  );

  const btn =
    'inline-flex items-center justify-center gap-2 bg-black text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-gray-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  const input =
    'flex-1 min-w-0 rounded-xl bg-[#F5F5F5] border border-black/10 px-4 py-2.5 text-base tabular-nums focus:outline-none focus:border-black';

  return (
    <PageShell active="owner">
      <div className="max-w-3xl mx-auto">
        <PageTitle title="Owner dashboard" lead="Manage the SOLVER contracts. Only the owner wallet can change anything; everyone else sees a read-only view." />

        <div className="rounded-2xl bg-white border border-black/10 p-5 mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            {account ? (
              <>
                <p className="font-medium tabular-nums">{short(account)}</p>
                <p className="text-black/55">
                  {vaultOwner || stakingOwner
                    ? `Owner of ${[vaultOwner && 'sUSD', stakingOwner && 'staking'].filter(Boolean).join(' and ')}`
                    : 'Not the owner: read-only'}
                  {walletUsdc !== null ? ` · ${formatUnits(walletUsdc, d, 2)} USDG in wallet` : ''}
                </p>
              </>
            ) : (
              <p className="text-black/60">Connect the owner wallet to manage the contracts.</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={load} disabled={loading} aria-label="Refresh" className="w-10 h-10 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center cursor-pointer">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            {!account && (
              <button type="button" onClick={connect} className={btn}>
                <Wallet className="w-4 h-4" /> Connect
              </button>
            )}
          </div>
        </div>

        {(busy || notice || error || lastTx) && (
          <div className="mb-4 space-y-2" aria-live="polite">
            {busy && <p className="text-sm rounded-xl bg-black/5 px-4 py-3">{busy}</p>}
            {notice && !busy && <p className="text-sm rounded-xl bg-emerald-50 text-emerald-800 px-4 py-3">{notice}</p>}
            {error && <p className="text-sm rounded-xl bg-red-50 text-red-700 px-4 py-3" role="alert">{error}</p>}
            {lastTx && (
              <a href={explorerTx(lastTx)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-black/60 hover:text-black">
                Last transaction {short(lastTx)} <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {/* Vault */}
        <section className="rounded-2xl bg-white border border-black/10 p-6 mb-4">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-medium inline-flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" /> sUSD vault
            </h2>
            <span className={`text-xs font-medium rounded-full px-3 py-1 ${vault?.depositsPaused ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
              {vault ? (vault.depositsPaused ? 'Deposits paused' : 'Deposits open') : '…'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
            <Stat label="USDG held" value={vault ? formatUnits(vault.totalAssets, d, 2) : '—'} />
            <Stat label="sUSD supply" value={vault ? formatUnits(vault.totalSupply, d, 2) : '—'} />
            <Stat label="Owner" value={owners.vault ? short(owners.vault) : '—'} />
          </div>
          <button type="button" onClick={toggleDeposits} disabled={!vaultOwner || !!busy || !vault} className={btn}>
            {vault?.depositsPaused ? 'Resume deposits' : 'Pause deposits'}
          </button>
          <p className="text-xs text-black/50 mt-2">Pausing stops new deposits only. Redemptions can never be paused.</p>
        </section>

        {/* Staking */}
        <section className="rounded-2xl bg-white border border-black/10 p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-medium">sUSD staking</h2>
            {staking && (
              <span className={`text-xs font-medium rounded-full px-3 py-1 ${staking.stakingPaused ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
                {staking.stakingPaused ? 'New stakes paused' : 'Open for stakes'}
              </span>
            )}
          </div>

          {!isStakingDeployed() ? (
            <p className="text-sm text-black/60">Set VITE_SOLV_STAKING_CONTRACT in Vercel to manage staking here.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
                <Stat label="sUSD staked" value={staking ? formatUnits(staking.totalStaked, d, 2) : '—'} />
                <Stat label="Reserved for stakers" value={staking ? `${formatUnits(staking.totalRewardDebt, d, 2)} USDG` : '—'} />
                <Stat label="Unreserved pool" value={staking ? `${formatUnits(staking.availableRewards, d, 2)} USDG` : '—'} />
                <Stat label="Owner" value={owners.staking ? short(owners.staking) : '—'} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2 mb-5">
                <div>
                  <p className="text-sm font-medium mb-1">Fund reward pool</p>
                  <p className="text-xs text-black/55 mb-2">Approve, then send USDG from your wallet into the pool.</p>
                  <div className="flex gap-2">
                    <input className={input} inputMode="decimal" placeholder="USDG" value={fundAmt} onChange={(e) => setFundAmt(e.target.value)} aria-label="USDG to fund" />
                    <button type="button" onClick={fund} disabled={!account || !!busy || !fundAmt} className={btn}>
                      Fund
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Withdraw unreserved USDG</p>
                  <p className="text-xs text-black/55 mb-2">Only USDG not promised to stakers can leave.</p>
                  <div className="flex gap-2">
                    <input className={input} inputMode="decimal" placeholder="USDG" value={withdrawAmt} onChange={(e) => setWithdrawAmt(e.target.value)} aria-label="USDG to withdraw" />
                    <button type="button" onClick={withdraw} disabled={!stakingOwner || !!busy || !withdrawAmt} className={btn}>
                      Withdraw
                    </button>
                  </div>
                </div>
              </div>

              <button type="button" onClick={toggleStaking} disabled={!stakingOwner || !!busy || !staking} className={btn}>
                {staking?.stakingPaused ? 'Resume new stakes' : 'Pause new stakes'}
              </button>
              <p className="text-xs text-black/50 mt-2">Pausing stops new stakes only. Claims and withdrawals always work.</p>
            </>
          )}
        </section>

        <p className="text-xs text-black/45 mt-6">
          Tip: move ownership to a Safe multisig on Robinhood Chain so a single lost phone can’t control the contracts.
        </p>
      </div>
    </PageShell>
  );
}
