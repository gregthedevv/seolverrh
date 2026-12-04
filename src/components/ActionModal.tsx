import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink, RefreshCw, ShieldCheck, Wallet, X } from 'lucide-react';
import { LogoIcon } from './LogoIcon';
import type { ModalView } from './Navbar';
import { APP_URL, routeHref } from '../lib/appUrl';
import { type Activity, fetchStakingActivity, fetchVaultActivity } from '../lib/activity';
import { ActivityList } from './ActivityList';
import { connectWalletConnect, isWalletConnectEnabled, mobileWalletLinks, qrDataUrl } from '../lib/walletconnect';
import {
  type AccountState,
  type StakingState,
  type VaultState,
  STAKE_TIERS,
  formatApr,
  quoteReward,
  fetchStakingState,
  isStakingDeployed,
  ELYSIUM_MAINNET,
  encode,
  explorerAddress,
  explorerTx,
  fetchAccountState,
  fetchHypeBalance,
  fetchVaultState,
  formatUnits,
  getInjectedProvider,
  isSolvDeployed,
  isValidEvmAddress,
  addSusdToWallet,
  hasBrowserWallet,
  isUsingWalletConnect,
  setExternalProvider,
  type Eip1193Provider,
  parseUnits,
  setReadFallback,
  toInputString,
  waitForReceipt,
} from '../lib/elysiumRpc';

interface ActionModalProps {
  view: ModalView;
  onClose: () => void;
  onSwitchView: (view: ModalView) => void;
}

const FAQ_ITEMS = [
  {
    q: 'What backs sUSD?',
    a: 'Each sUSD is minted only when someone deposits the same amount of canonical USDG on Robinhood Chain into the sUSD contract. The USDG stays in the contract, and anyone can check that its balance covers the sUSD supply on the Stats page or the Robinhood Chain explorer.',
  },
  {
    q: 'Can I get my USDG back at any time?',
    a: 'Yes. Redeeming burns your sUSD and sends the same amount of USDG to your wallet in the same transaction. Redemptions cannot be paused by anyone, including the contract owner.',
  },
  {
    q: 'How does staking work?',
    a: 'Lock sUSD for 30, 90, 180 or 360 days at a fixed APR of 5.6%, 12.6%, 19.3% or 26.2%, paid in USDG. Your full reward is fixed when you stake and accrues every second; claim it any time. Your sUSD unlocks when the lock ends.',
  },
  {
    q: 'Where do staking rewards come from?',
    a: 'From a USDG reward pool funded by the SOLVER team. A stake is only accepted if the pool already holds enough unreserved USDG to pay its full reward, and that USDG is then reserved for you. The vault itself does not earn yield.',
  },
  {
    q: 'Can I unstake early?',
    a: 'No. Staked sUSD stays locked until its unlock date. Rewards that have accrued can be claimed at any time before that.',
  },
  {
    q: 'What does it cost?',
    a: 'There are no protocol fees. You only pay Robinhood Chain network gas in ETH, which is usually a small amount per transaction.',
  },
  {
    q: 'What is SLVR staking?',
    a: 'A planned option to stake the SLVR token with the same lock periods and APRs. The SLVR token and its staking contract are not live yet.',
  },
  {
    q: 'What are the risks?',
    a: 'Smart contract bugs, issues with USDG or its issuer Paxos, and issues with Robinhood Chain or its bridges could all cause losses. Robinhood Chain mainnet launched on July 1, 2026, and the SOLVER contracts have not been independently audited yet. Only deposit what you can afford to lose.',
  },
];

function formatAddress(addr: string): string {
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

const errMsg = (err: unknown, fallback: string) => {
  const e = err as { message?: string; code?: number; shortMessage?: string };
  if (e?.code === 4001) return 'Request rejected in wallet.';
  return e?.shortMessage || e?.message || fallback;
};

type Tab = 'deposit' | 'redeem' | 'send' | 'stake';

// Wallet verified in this page session (connect + signature). Kept outside the
// component so closing the dialog does not disconnect; a page reload does.
let sessionAccount: string | null = null;

const toHexUtf8 = (text: string) =>
  '0x' + Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, '0')).join('');

const randomNonce = () => {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

export function SolvApp({ mode = 'vault' }: { mode?: 'vault' | 'stake' }) {
  const [account, setAccountState] = useState<string | null>(sessionAccount);
  const setAccount = (a: string | null) => {
    sessionAccount = a;
    setAccountState(a);
  };
  const [chainHex, setChainHex] = useState<string | null>(null);
  const [vault, setVault] = useState<VaultState | null>(null);
  const [acct, setAcct] = useState<AccountState | null>(null);
  const [staking, setStaking] = useState<StakingState | null>(null);
  const [tier, setTier] = useState(3);
  const [guideOpen, setGuideOpen] = useState<boolean | null>(null);
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  // WalletConnect pairing URI ('' while starting, null when no sheet is shown)
  const [wcUri, setWcUri] = useState<string | null>(null);
  const [wcQr, setWcQr] = useState<string | null>(null);
  const [hypeOnly, setHypeOnly] = useState<bigint | null>(null);
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState<Tab>(mode === 'stake' ? 'stake' : 'deposit');
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const deployed = isSolvDeployed();
  const stakingLive = isStakingDeployed();
  const onRobinhoodChain = chainHex?.toLowerCase() === ELYSIUM_MAINNET.chainIdHex;
  const decimals = vault?.usdcDecimals ?? 6;

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const tasks: Promise<unknown>[] = [];
      if (deployed) tasks.push(fetchVaultState().then(setVault));
      if (account && deployed) tasks.push(fetchAccountState(account).then(setAcct));
      if (stakingLive) tasks.push(fetchStakingState(account).then(setStaking));
      if (account && !deployed) tasks.push(fetchHypeBalance(account).then(setHypeOnly));
      await Promise.all(tasks);
    } catch (err) {
      setError(errMsg(err, 'Could not reach the Robinhood Chain RPC.'));
    } finally {
      setLoading(false);
    }
  }, [account, deployed, stakingLive]);

  // Never auto-connect: the user must connect and sign every page session.
  // If the wallet switches account, drop the verified session.
  useEffect(() => {
    const eth = getInjectedProvider();
    if (!eth) return;
    eth.request({ method: 'eth_chainId' })
      .then((c) => setChainHex(String(c).toLowerCase()))
      .catch(() => {});
    const onAccounts = (a: unknown) => {
      const next = (((a as string[]) || [])[0] ?? '').toLowerCase();
      if (!sessionAccount || next !== sessionAccount.toLowerCase()) {
        setAccount(null);
        setAcct(null);
        setHypeOnly(null);
        setLastTx(null);
      }
    };
    const onChain = (c: unknown) => setChainHex(String(c).toLowerCase());
    eth.on?.('accountsChanged', onAccounts);
    eth.on?.('chainChanged', onChain);
    return () => {
      eth.removeListener?.('accountsChanged', onAccounts);
      eth.removeListener?.('chainChanged', onChain);
    };
  }, []);

  useEffect(() => {
    setReadFallback(onRobinhoodChain ? getInjectedProvider() ?? null : null);
  }, [onRobinhoodChain]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loadActivity = useCallback(async () => {
    if (!account || !deployed) return;
    setActivityLoading(true);
    setActivityError('');
    try {
      setActivity(mode === 'stake' ? await fetchStakingActivity(account) : await fetchVaultActivity(account));
    } catch (err) {
      setActivityError(errMsg(err, 'Could not load your history.'));
    } finally {
      setActivityLoading(false);
    }
  }, [account, deployed, mode]);

  // New wallet: forget the old history; reload it if the panel is open.
  useEffect(() => {
    setActivity(null);
    if (activityOpen) loadActivity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  // Render the WalletConnect QR when a pairing URI arrives.
  useEffect(() => {
    setWcQr(null);
    if (!wcUri) return;
    let alive = true;
    qrDataUrl(wcUri)
      .then((url) => alive && setWcQr(url))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [wcUri]);

  const refreshButton = (
    <button
      type="button"
      onClick={() => {
        setError('');
        refresh();
      }}
      disabled={loading}
      aria-label="Refresh balances"
      title="Refresh"
      className="w-9 h-9 shrink-0 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center cursor-pointer disabled:opacity-60"
    >
      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
    </button>
  );

  const switchToRobinhoodChain = async () => {
    const eth = getInjectedProvider();
    if (!eth) return;
    try {
      await eth.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: ELYSIUM_MAINNET.chainIdHex }],
      });
    } catch (err) {
      const code = (err as { code?: number })?.code;
      if (code !== 4902 && code !== -32603) throw err;
      await eth.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: ELYSIUM_MAINNET.chainIdHex,
            chainName: ELYSIUM_MAINNET.chainName,
            nativeCurrency: ELYSIUM_MAINNET.nativeCurrency,
            rpcUrls: [ELYSIUM_MAINNET.rpcUrl],
            blockExplorerUrls: [ELYSIUM_MAINNET.explorerUrl],
          },
        ],
      });
    }
    setChainHex(ELYSIUM_MAINNET.chainIdHex);
  };

  const connect = async (via: 'auto' | 'injected' | 'walletconnect' = 'auto') => {
    setError('');
    const useWc = via === 'walletconnect' || (via === 'auto' && !hasBrowserWallet() && isWalletConnectEnabled());
    if (!useWc && !hasBrowserWallet()) {
      setError('No browser wallet found. Install MetaMask or Rabby, or open this page in your wallet app’s browser.');
      return;
    }
    try {
      // Step 1: connect the wallet and make sure it is on Robinhood Chain.
      setBusy('Step 1/2 · Connect in wallet…');
      let eth: Eip1193Provider;
      let addr: string | undefined;
      if (useWc) {
        setWcUri('');
        const session = await connectWalletConnect((uri) => setWcUri(uri));
        setWcUri(null);
        setExternalProvider(session.provider);
        session.provider.on('disconnect', () => {
          setExternalProvider(null);
          setAccount(null);
          setAcct(null);
        });
        session.provider.on('accountsChanged', (a: unknown) => {
          const next = (((a as string[]) || [])[0] ?? '').toLowerCase();
          if (!sessionAccount || next !== sessionAccount.toLowerCase()) setAccount(null);
        });
        session.provider.on('chainChanged', (c: unknown) => setChainHex(String(c).toLowerCase()));
        eth = session.provider;
        addr = session.account;
      } else {
        setExternalProvider(null);
        eth = getInjectedProvider()!;
        const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
        addr = accounts?.[0];
      }
      if (!addr) throw new Error('No account was approved.');
      const c = String(await eth.request({ method: 'eth_chainId' })).toLowerCase();
      setChainHex(c);
      if (c !== ELYSIUM_MAINNET.chainIdHex) await switchToRobinhoodChain();

      // Step 2: sign a free message to confirm you control this wallet.
      setBusy('Step 2/2 · Sign in wallet…');
      const message = [
        'SOLVER sign-in',
        `Network: Robinhood Chain (chain ${ELYSIUM_MAINNET.chainIdDecimal})`,
        `Address: ${addr}`,
        `Nonce: ${randomNonce()}`,
        `Issued at: ${new Date().toISOString()}`,
        'This signature is free and does not send a transaction.',
      ].join('\n');
      const signature = await eth.request({ method: 'personal_sign', params: [toHexUtf8(message), addr] });
      if (!signature) throw new Error('Signature was not provided.');
      setAccount(addr);
    } catch (err) {
      setWcUri(null);
      setError(errMsg(err, 'Could not connect wallet.'));
    } finally {
      setBusy(null);
    }
  };

  const disconnect = () => {
    if (isUsingWalletConnect()) {
      const wc = getInjectedProvider() as { disconnect?: () => Promise<void> } | undefined;
      wc?.disconnect?.().catch(() => {});
      setExternalProvider(null);
    } else {
      // Best effort: also revoke the site's wallet permission so the next
      // connect asks again. Not every wallet supports this.
      getInjectedProvider()
        ?.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] })
        .catch(() => {});
    }
    setAccount(null);
    setAcct(null);
    setHypeOnly(null);
    setLastTx(null);
    setNotice('');
  };

  const sendTx = async (to: string, data: string, label: string) => {
    const eth = getInjectedProvider();
    if (!eth || !account) throw new Error('Connect your wallet first.');
    setBusy(`${label}: confirm in wallet…`);
    const hash = (await eth.request({
      method: 'eth_sendTransaction',
      params: [{ from: account, to, data }],
    })) as string;
    setLastTx(hash);
    setBusy(`${label}: waiting for confirmation…`);
    await waitForReceipt(hash);
    return hash;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!account) return connect();
    if (!onRobinhoodChain) {
      try {
        await switchToRobinhoodChain();
      } catch (err) {
        setError(errMsg(err, 'Switch your wallet to Robinhood Chain first.'));
      }
      return;
    }
    if (!deployed || !acct || !vault) return;

    try {
      const amt = parseUnits(amount, decimals);
      const vaultAddr = ELYSIUM_MAINNET.solvContract;

      if (tab === 'deposit') {
        if (vault.depositsPaused) throw new Error('Deposits are paused right now. Redemptions still work.');
        if (amt > acct.usdc) throw new Error('Not enough USDG in this wallet.');
        if (acct.usdcAllowance < amt) {
          await sendTx(ELYSIUM_MAINNET.usdcAddress, encode.approve(vaultAddr, amt), 'Step 1/2 · Approve USDG');
        }
        await sendTx(vaultAddr, encode.deposit(amt), acct.usdcAllowance < amt ? 'Step 2/2 · Deposit' : 'Deposit');
        setNotice(`Deposited ${formatUnits(amt, decimals)} USDG and received ${formatUnits(amt, decimals)} sUSD.`);
      } else if (tab === 'redeem') {
        if (amt > acct.susd) throw new Error('Not enough sUSD in this wallet.');
        await sendTx(vaultAddr, encode.redeem(amt), 'Redeem');
        setNotice(`Redeemed ${formatUnits(amt, decimals)} sUSD for ${formatUnits(amt, decimals)} USDG.`);
      } else if (tab === 'stake') {
        if (!stakingLive || !staking) throw new Error('Staking is not live yet.');
        if (staking.stakingPaused) throw new Error('New stakes are paused right now.');
        if (amt > acct.susd) throw new Error('Not enough sUSD in this wallet.');
        const reward = quoteReward(amt, tier);
        if (reward === 0n) throw new Error('Amount is too small to earn any reward.');
        if (reward > staking.availableRewards)
          throw new Error(
            `The reward pool can only cover ${formatUnits(staking.availableRewards, decimals, 2)} USDG of new rewards right now. Try a smaller amount or a shorter lock.`
          );
        const st = ELYSIUM_MAINNET.stakingContract;
        const needsApprove = staking.susdAllowance < amt;
        if (needsApprove) {
          await sendTx(vaultAddr, encode.approve(st, amt), 'Step 1/2 · Approve sUSD');
        }
        await sendTx(st, encode.stake(amt, tier), needsApprove ? 'Step 2/2 · Stake' : 'Stake');
        const t = STAKE_TIERS[tier];
        setNotice(`Staked ${formatUnits(amt, decimals)} sUSD for ${t.label} at ${formatApr(t.aprBps)} APR. You will earn ${formatUnits(reward, decimals, 4)} USDG.`);
      } else {
        const to = recipient.trim();
        if (!isValidEvmAddress(to)) throw new Error('Enter a valid 0x recipient address.');
        if (to.toLowerCase() === vaultAddr.toLowerCase()) throw new Error('Do not send sUSD to the contract itself. Use Redeem instead.');
        if (amt > acct.susd) throw new Error('Not enough sUSD in this wallet.');
        await sendTx(vaultAddr, encode.transfer(to, amt), 'Send');
        setNotice(`Sent ${formatUnits(amt, decimals)} sUSD to ${formatAddress(to)}.`);
        setRecipient('');
      }
      setAmount('');
      await refresh();
      if (activity !== null) loadActivity();
    } catch (err) {
      setError(errMsg(err, 'Transaction failed.'));
    } finally {
      setBusy(null);
    }
  };

  const stakingAction = async (data: string, label: string, done: string) => {
    setError('');
    setNotice('');
    try {
      if (!onRobinhoodChain) await switchToRobinhoodChain();
      await sendTx(ELYSIUM_MAINNET.stakingContract, data, label);
      setNotice(done);
      await refresh();
      if (activity !== null) loadActivity();
    } catch (err) {
      setError(errMsg(err, 'Transaction failed.'));
    } finally {
      setBusy(null);
    }
  };

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const maxFor = (): bigint | null => {
    if (!acct) return null;
    return tab === 'deposit' ? acct.usdc : acct.susd;
  };

  const stakePreview = (() => {
    const t = STAKE_TIERS[tier];
    const until = new Date(Date.now() + t.days * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    let amt: bigint | null = null;
    try {
      amt = amount ? parseUnits(amount, decimals) : null;
    } catch {
      amt = null;
    }
    const earn = amt ? `You earn ${formatUnits(quoteReward(amt, tier), decimals, 4)} USDG over ${t.days} days. ` : '';
    return `${earn}Locked until ${until}. Rewards accrue every second and can be claimed any time; the sUSD unlocks after ${t.days} days.`;
  })();

  const hype = acct?.hype ?? hypeOnly;
  const guideIsOpen =
    guideOpen ?? (!account || (acct !== null && (acct.hype === 0n || (acct.usdc === 0n && acct.susd === 0n))));
  const backed = vault ? vault.totalAssets >= vault.totalSupply : null;

  const buttonLabel = !account
    ? 'Connect wallet'
    : !onRobinhoodChain
    ? 'Switch to Robinhood Chain'
    : busy
    ? busy
    : tab === 'deposit'
    ? 'Deposit USDG'
    : tab === 'redeem'
    ? 'Redeem to USDG'
    : tab === 'stake'
    ? `Stake for ${STAKE_TIERS[tier].label}`
    : 'Send sUSD';

  return (
    <div className="space-y-4">
      {/* Connection */}
      <div className="rounded-2xl bg-white p-5 border border-black/10">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium">Wallet</p>
            {account && refreshButton}
          </div>
          {account ? (
            <div className="flex items-center gap-2">
              <a
                href={explorerAddress(account)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium bg-[#F5F5F5] px-4 py-2 rounded-full tabular-nums hover:bg-black/5"
              >
                <span className={`w-2 h-2 rounded-full ${onRobinhoodChain ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {formatAddress(account)}
              </a>
              <button
                type="button"
                onClick={disconnect}
                className="text-xs font-medium text-black/60 hover:text-black px-1.5 py-2 cursor-pointer whitespace-nowrap"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {(hasBrowserWallet() || !isWalletConnectEnabled()) && (
                <button
                  type="button"
                  onClick={() => connect('injected')}
                  disabled={!!busy}
                  className="inline-flex items-center justify-center gap-2 bg-black text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-gray-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Wallet className="w-4 h-4" />
                  <span>{busy ?? (isWalletConnectEnabled() ? 'Browser wallet' : 'Connect wallet')}</span>
                </button>
              )}
              {isWalletConnectEnabled() && (
                <button
                  type="button"
                  onClick={() => connect('walletconnect')}
                  disabled={!!busy}
                  className={`inline-flex items-center justify-center gap-2 text-sm font-medium px-5 py-2.5 rounded-full transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                    hasBrowserWallet() ? 'bg-[#F5F5F5] text-black hover:bg-black/10' : 'bg-black text-white hover:bg-gray-800'
                  }`}
                >
                  <span>{!hasBrowserWallet() && busy ? busy : 'WalletConnect'}</span>
                </button>
              )}
            </div>
          )}
        </div>
        {!account && (
          <p className="text-xs text-black/50 mt-3">
            Two confirmations in your wallet: approve the connection, then sign a free message. No gas is used.
            {isWalletConnectEnabled() && ' Use WalletConnect to connect a phone wallet by QR code or link.'}
          </p>
        )}

        {wcUri !== null && (
          <div className="mt-4 rounded-2xl border border-black/10 bg-[#F5F5F5] p-4" role="dialog" aria-label="WalletConnect">
            <div className="flex items-center justify-between gap-3 mb-3">
              <p className="text-sm font-medium">Connect with WalletConnect</p>
              <button
                type="button"
                onClick={() => {
                  setWcUri(null);
                  setBusy(null);
                }}
                className="text-xs font-medium text-black/60 hover:text-black cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {!wcUri ? (
              <p className="text-sm text-black/55">Starting WalletConnect…</p>
            ) : (
              <>
                <div className="hidden sm:flex justify-center mb-3">
                  {wcQr ? (
                    <img src={wcQr} alt="WalletConnect QR code" width={220} height={220} className="rounded-xl bg-white p-2" />
                  ) : (
                    <div className="w-[220px] h-[220px] rounded-xl bg-white flex items-center justify-center text-xs text-black/45">QR loading…</div>
                  )}
                </div>
                <p className="text-xs text-black/55 mb-2 sm:text-center">
                  Scan with your phone wallet, or open it directly:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {mobileWalletLinks(wcUri).map((w) => (
                    <a
                      key={w.name}
                      href={w.href}
                      className="text-center text-sm font-medium bg-white border border-black/10 rounded-xl px-3 py-2.5 hover:border-black/30"
                    >
                      {w.name}
                    </a>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => copy('wc', wcUri)}
                  className="mt-2 w-full text-xs font-medium text-black/60 hover:text-black py-2 cursor-pointer"
                >
                  {copied === 'wc' ? 'Link copied' : 'Copy connection link'}
                </button>
              </>
            )}
          </div>
        )}

        {account && !onRobinhoodChain && (
          <button
            type="button"
            onClick={() => switchToRobinhoodChain().catch((err) => setError(errMsg(err, 'Could not switch network.')))}
            className="mt-3 w-full rounded-xl bg-amber-50 text-amber-900 text-xs font-medium px-4 py-2.5 text-left cursor-pointer hover:bg-amber-100"
          >
            Your wallet is on another network. Tap to switch to Robinhood Chain (chain {ELYSIUM_MAINNET.chainIdDecimal}).
          </button>
        )}

        {account && (
          <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-black/10 text-xs">
            {[
              ['ETH', hype !== null ? formatUnits(hype, 18, 4) : '—'],
              ['USDG', acct ? formatUnits(acct.usdc, decimals, 2) : '—'],
              ['sUSD', acct ? formatUnits(acct.susd, decimals, 2) : '—'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F5F5F5] px-3 py-2.5">
                <p className="text-black/55">{label}</p>
                <p className="text-sm font-medium tabular-nums truncate">{value}</p>
              </div>
            ))}
          </div>
        )}
        {account && deployed && (
          <button
            type="button"
            onClick={async () => {
              const eth = getInjectedProvider();
              if (!eth) return;
              try {
                if (!onRobinhoodChain) await switchToRobinhoodChain();
                if (await addSusdToWallet(eth, decimals)) setNotice('sUSD added to your wallet.');
              } catch (err) {
                setError(errMsg(err, 'Your wallet could not add sUSD. Add it manually with the contract address.'));
              }
            }}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-black/70 hover:text-black cursor-pointer"
          >
            <span className="w-5 h-5 rounded-full bg-black/5 flex items-center justify-center text-sm leading-none">+</span>
            Add sUSD to wallet
          </button>
        )}
      </div>

      {mode === 'vault' && (
        <details
          className="group rounded-2xl bg-white border border-black/10 open:pb-1"
          open={guideIsOpen}
        >
          <summary
            onClick={(e) => {
              e.preventDefault();
              setGuideOpen(!guideIsOpen);
            }}
            className="flex items-center justify-between gap-3 p-5 cursor-pointer list-none"
          >
            <span>
              <span className="block text-sm font-medium">New to Robinhood Chain? Get set up</span>
              <span className="block text-xs text-black/55">You need ETH for gas and USDG on Robinhood Chain to deposit.</span>
            </span>
            <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-open:rotate-90" />
          </summary>
          <ol className="px-5 pb-4 space-y-3 text-sm">
            {[
              {
                t: 'Add the Robinhood Chain network',
                d: (
                  <>
                    Chain ID {ELYSIUM_MAINNET.chainIdDecimal}, gas token ETH.{' '}
                    {getInjectedProvider() && (
                      <button
                        type="button"
                        onClick={() => switchToRobinhoodChain().catch((err) => setError(errMsg(err, 'Could not add Robinhood Chain.')))}
                        className="font-medium underline underline-offset-2 cursor-pointer"
                      >
                        {onRobinhoodChain ? 'Added ✓' : 'Add to wallet'}
                      </button>
                    )}
                  </>
                ),
              },
              {
                t: 'Get ETH for gas',
                d: (
                  <>
                    Bridge ETH from Ethereum with the Arbitrum canonical bridge, or use a partner route from Robinhood’s
                    bridging docs. A little is enough for many transactions.
                  </>
                ),
              },
              {
                t: 'Get USDG on Robinhood Chain',
                d: (
                  <>
                    Bridge stablecoins through a route from Robinhood’s docs (they usually arrive as USDG), or swap for
                    USDG on Robinhood Chain. The official USDG is{' '}
                    <a href={explorerAddress(ELYSIUM_MAINNET.usdcAddress)} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2 break-all">
                      {formatAddress(ELYSIUM_MAINNET.usdcAddress)}
                    </a>
                    ; look-alike “USDG” tokens won’t work here.
                  </>
                ),
              },
              { t: 'Deposit', d: <>Come back here, deposit USDG and receive sUSD 1:1.</> },
            ].map((step, i) => (
              <li key={step.t} className="flex gap-3">
                <span className="w-6 h-6 shrink-0 rounded-full bg-[#2B2644] text-white text-xs font-medium flex items-center justify-center">{i + 1}</span>
                <div>
                  <p className="font-medium">{step.t}</p>
                  <p className="text-black/60 text-[13px] leading-relaxed">{step.d}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mx-5 mb-4 rounded-xl bg-amber-50 border border-amber-200/70 px-3.5 py-3 text-xs text-black/70 leading-relaxed">
            Only use bridges listed in{' '}
            <a href="https://docs.robinhood.com/chain/bridging/" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
              Robinhood’s bridging docs
            </a>
            . Fake Robinhood Chain bridges exist; check the address bar before connecting your wallet.
          </div>
        </details>
      )}

      {!deployed ? (
        <div className="rounded-2xl bg-[#2B2644] text-white p-6">
          <p className="text-lg font-medium mb-1">Deposits open soon</p>
          <p className="text-sm text-white/65 leading-relaxed">
            The sUSD contract is not live on Robinhood Chain yet. Once it is deployed, you will be able to
            deposit USDG here and receive sUSD 1:1. You can already connect your wallet and check your
            ETH balance.
          </p>
        </div>
      ) : (
        <>
          {/* Action panel */}
          {!(mode === 'stake' && !stakingLive) && (
          <div className="rounded-2xl bg-[#2B2644] text-white p-6">
            {mode === 'stake' ? (
              <p className="text-lg font-medium mb-4">Stake sUSD</p>
            ) : (
            <div className="inline-flex items-center gap-1 p-1 bg-white/10 rounded-full mb-5" role="tablist">
              {(['deposit', 'redeem', 'send'] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => {
                    setTab(t);
                    setError('');
                    setNotice('');
                  }}
                  className={`px-3 sm:px-4 py-1.5 text-sm font-medium rounded-full cursor-pointer transition-colors capitalize ${
                    tab === t ? 'bg-white text-black' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            )}

            <form onSubmit={submit} className="space-y-3">
              {tab === 'stake' && stakingLive && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Lock period">
                  {STAKE_TIERS.map((t) => {
                    const on = tier === t.tier;
                    return (
                      <button
                        key={t.tier}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setTier(t.tier)}
                        className={`rounded-xl px-2 py-2.5 text-left cursor-pointer border transition-colors ${
                          on ? 'bg-white text-black border-white' : 'bg-white/5 border-white/15 text-white hover:bg-white/10'
                        }`}
                      >
                        <span className="block text-sm font-medium">{t.label}</span>
                        <span className={`block text-lg font-medium tabular-nums leading-tight ${on ? 'text-emerald-700' : 'text-emerald-300'}`}>
                          {formatApr(t.aprBps)}
                        </span>
                        <span className={`block text-xs ${on ? 'text-black/55' : 'text-white/55'}`}>APR</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {tab === 'send' && (
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="Recipient 0x… address on Robinhood Chain"
                  aria-label="Recipient address"
                  className="w-full rounded-xl bg-white/10 border border-white/15 px-4 py-3 text-base text-white placeholder:text-white/40 focus:outline-none focus:border-white/50"
                />
              )}
              <div className="flex items-center rounded-xl bg-white/10 border border-white/15 px-4 py-2 focus-within:border-white/50">
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  aria-label="Amount"
                  className="flex-1 min-w-0 bg-transparent text-2xl font-medium tabular-nums text-white placeholder:text-white/30 focus:outline-none"
                />
                <span className="text-white/60 text-sm mr-3">{tab === 'deposit' ? 'USDG' : 'sUSD'}</span>
                {maxFor() !== null && (
                  <button
                    type="button"
                    onClick={() => setAmount(toInputString(maxFor()!, decimals))}
                    className="text-xs font-medium bg-white/15 hover:bg-white/25 rounded-full px-3 py-1 cursor-pointer"
                  >
                    Max
                  </button>
                )}
              </div>
              <p className="text-xs text-white/55">
                {tab === 'deposit' && 'You receive the same amount of sUSD. First deposits ask for a USDG approval, then the deposit.'}
                {tab === 'redeem' && 'Your sUSD is burned and the same amount of USDG is sent to your wallet.'}
                {tab === 'send' && 'Sends sUSD to another Robinhood Chain address. Transfers cannot be undone.'}
                {tab === 'stake' && stakePreview}
              </p>
              <button
                type="submit"
                disabled={!!busy || (account !== null && onRobinhoodChain && !acct) || (tab === 'stake' && !stakingLive)}
                className="w-full inline-flex items-center justify-center gap-2 bg-white text-black text-base font-medium px-6 py-3 rounded-full hover:bg-white/90 transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy && <RefreshCw className="w-4 h-4 animate-spin" />}
                <span>{buttonLabel}</span>
              </button>
            </form>

            {notice && (
              <p className="mt-3 text-sm text-emerald-300 flex items-start gap-2" role="status">
                <Check className="w-4 h-4 mt-0.5 shrink-0" />
                {notice}
              </p>
            )}
            {lastTx && (
              <a
                href={explorerTx(lastTx)}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs text-white/70 hover:text-white"
              >
                Last transaction {formatAddress(lastTx)} <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          )}

          {mode === 'vault' && isStakingDeployed() && (
            <a
              href={routeHref('stake')}
              className="flex items-center justify-between gap-3 rounded-2xl bg-white p-5 border border-black/10 hover:border-black/25 transition-colors"
            >
              <span>
                <span className="block text-sm font-medium">Stake your sUSD</span>
                <span className="block text-xs text-black/55">Lock for 30 to 360 days and earn up to 26.2% APR in USDG.</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </a>
          )}

          {tab === 'stake' && !stakingLive && (
            <div className="rounded-2xl bg-white p-5 border border-black/10 text-sm text-black/65">
              Staking opens soon. Once the staking contract is live you can lock sUSD for 30, 90, 180 or 360 days and
              earn USDG rewards.
            </div>
          )}

          {tab === 'stake' && stakingLive && staking && (
            <div className="rounded-2xl bg-white p-5 border border-black/10">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-black/55">Rewards to claim</p>
                  <p className="text-xl font-medium tabular-nums">{formatUnits(staking.earned, decimals, 4)} USDG</p>
                </div>
                <button
                  type="button"
                  disabled={!!busy || !account || staking.earned === 0n}
                  onClick={() => stakingAction(encode.getReward(), 'Claim', `Claimed ${formatUnits(staking.earned, decimals, 4)} USDG.`)}
                  className="bg-black text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-gray-800 cursor-pointer disabled:opacity-40"
                >
                  Claim
                </button>
              </div>

              <div className="mt-4 pt-4 border-t border-black/10">
                <p className="text-sm font-medium mb-2">Your stakes</p>
                {staking.positions.filter((p) => !p.withdrawn).length === 0 ? (
                  <p className="text-xs text-black/55">No active stakes yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {staking.positions
                      .filter((p) => !p.withdrawn)
                      .map((p) => {
                        const unlocked = p.unlockAt * 1000 <= Date.now();
                        const t = STAKE_TIERS[p.tier] ?? STAKE_TIERS[0];
                        return (
                          <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F5F5] px-3 py-2.5 text-xs">
                            <div className="min-w-0">
                              <p className="text-sm font-medium tabular-nums">{formatUnits(p.amount, decimals, 2)} sUSD</p>
                              <p className="text-black/55">
                                {t.label} · {formatApr(t.aprBps)} · earns {formatUnits(p.reward, decimals, 2)} USDG ·{' '}
                                {unlocked
                                  ? 'Unlocked'
                                  : `Unlocks ${new Date(p.unlockAt * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={!!busy || !unlocked}
                              onClick={() => stakingAction(encode.withdraw(p.id), 'Withdraw', `Withdrew ${formatUnits(p.amount, decimals, 2)} sUSD and any remaining reward.`)}
                              className="shrink-0 bg-black text-white font-medium px-3.5 py-2 rounded-full cursor-pointer disabled:opacity-30"
                            >
                              Withdraw
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>

              <p className="text-xs text-black/55 mt-4 pt-3 border-t border-black/10">
                Total staked {formatUnits(staking.totalStaked, decimals, 2)} sUSD · Reward pool available for new stakes{' '}
                {formatUnits(staking.availableRewards, decimals, 2)} USDG. Every stake’s full reward is reserved in USDG when you
                stake, so the APR is fixed for your lock.
              </p>
            </div>
          )}

          {/* Proof of backing */}
          {mode === 'vault' && (
          <div className="rounded-2xl bg-white p-5 border border-black/10">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-sm font-medium inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> On-chain backing
              </p>
              <button
                type="button"
                onClick={refresh}
                disabled={loading}
                aria-label="Refresh"
                className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#F5F5F5] px-3 py-2.5">
                <p className="text-black/55">USDG held</p>
                <p className="text-sm font-medium tabular-nums">{vault ? formatUnits(vault.totalAssets, decimals, 2) : '—'}</p>
              </div>
              <div className="rounded-xl bg-[#F5F5F5] px-3 py-2.5">
                <p className="text-black/55">sUSD supply</p>
                <p className="text-sm font-medium tabular-nums">{vault ? formatUnits(vault.totalSupply, decimals, 2) : '—'}</p>
              </div>
            </div>
            <p className="text-xs text-black/55 mt-3">
              {backed === null
                ? 'Loading…'
                : backed
                ? 'Fully backed: the contract holds at least 1 USDG for every sUSD.'
                : 'Warning: USDG held is below sUSD supply.'}
              {vault?.depositsPaused ? ' Deposits are currently paused.' : ''}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 pt-3 border-t border-black/10 text-xs">
              <a href={explorerAddress(ELYSIUM_MAINNET.solvContract)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium hover:text-black/70">
                sUSD contract <ExternalLink className="w-3 h-3" />
              </a>
              <a href={explorerAddress(ELYSIUM_MAINNET.usdcAddress)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium hover:text-black/70">
                USDG token <ExternalLink className="w-3 h-3" />
              </a>
              <button type="button" onClick={() => copy('sc', ELYSIUM_MAINNET.solvContract)} className="inline-flex items-center gap-1 font-medium hover:text-black/70 cursor-pointer">
                Copy sUSD address {copied === 'sc' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>
          )}
        </>
      )}

      {account && deployed && (mode === 'vault' || stakingLive) && (
        <div className="rounded-2xl bg-white border border-black/10">
          <button
            type="button"
            onClick={() => {
              const next = !activityOpen;
              setActivityOpen(next);
              if (next && activity === null) loadActivity();
            }}
            aria-expanded={activityOpen}
            className="w-full flex items-center justify-between gap-3 p-5 cursor-pointer text-left"
          >
            <span>
              <span className="block text-sm font-medium">Your activity</span>
              <span className="block text-xs text-black/55">
                {mode === 'stake' ? 'Stakes, reward claims and withdrawals' : 'Deposits, redemptions and transfers'}
              </span>
            </span>
            <ArrowRight className={`w-4 h-4 shrink-0 transition-transform ${activityOpen ? 'rotate-90' : ''}`} />
          </button>
          {activityOpen && (
            <div className="px-5 pb-4 -mt-2">
              {activityLoading && !activity ? (
                <p className="text-sm text-black/55 py-2">Loading your history…</p>
              ) : activityError ? (
                <p className="text-sm text-red-700 py-2">{activityError}</p>
              ) : (
                <ActivityList items={activity ?? []} decimals={decimals} />
              )}
              <button
                type="button"
                onClick={loadActivity}
                disabled={activityLoading}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-black/60 hover:text-black cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${activityLoading ? 'animate-spin' : ''}`} /> Reload history
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="text-sm text-red-700 bg-red-50 rounded-xl px-4 py-3" role="alert">
          {error}
        </p>
      )}

      <p className="text-xs text-black/50 leading-relaxed">
        Non-custodial: transactions are signed in your own wallet. You need a little ETH on Robinhood Chain for gas,
        and USDG on Robinhood Chain to deposit. The contract is unaudited; only deposit what you can afford to lose.
      </p>
    </div>
  );
}

export function ActionModal({ view, onClose, onSwitchView }: ActionModalProps) {
  useEffect(() => {
    if (!view) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [view, onClose]);

  if (!view) return null;

  const title = (text: string) => (
    <h2
      id="solv-modal-title"
      className="text-3xl sm:text-4xl font-medium leading-tight mb-3"
      style={{ letterSpacing: '-0.03em' }}
    >
      {text}
    </h2>
  );

  const card = (heading: string, body: React.ReactNode) => (
    <div className="rounded-2xl bg-white p-5 border border-black/10">
      <h3 className="text-base font-medium mb-1">{heading}</h3>
      <div className="text-sm text-black/65 leading-relaxed">{body}</div>
    </div>
  );

  const cta = (label: string, next: ModalView) =>
    next === 'wallet' ? (
      <a
        href={APP_URL}
        className="inline-flex items-center gap-3 bg-black text-white text-base font-medium pl-7 pr-2 py-2 rounded-full hover:bg-gray-800 transition-colors duration-200 cursor-pointer"
      >
        <span>{label}</span>
        <span className="bg-white rounded-full p-2 flex items-center justify-center">
          <ArrowRight className="w-4 h-4 text-black" />
        </span>
      </a>
    ) : (
    <button
      type="button"
      onClick={() => onSwitchView(next)}
      className="inline-flex items-center gap-3 bg-black text-white text-base font-medium pl-7 pr-2 py-2 rounded-full hover:bg-gray-800 transition-colors duration-200 cursor-pointer"
    >
      <span>{label}</span>
      <span className="bg-white rounded-full p-2 flex items-center justify-center">
        <ArrowRight className="w-4 h-4 text-black" />
      </span>
    </button>
    );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="solv-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl rounded-3xl bg-[#F5F5F5] p-6 sm:p-10 shadow-2xl border border-black/10 text-black my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <LogoIcon className="w-6 h-6 text-black" />
            <span className="text-lg font-medium tracking-tight">SOLVER</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full bg-black/5 hover:bg-black/10 flex items-center justify-center transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-black"
          >
            <X className="w-4 h-4 text-black" />
          </button>
        </div>

        {(view === 'wallet' || view === 'join') && (
          <div>
            {title('sUSD')}
            <p className="text-black/70 text-base leading-relaxed mb-6">
              Deposit USDG on Robinhood Chain and get sUSD 1:1. Redeem back to USDG whenever you want.
            </p>
            <SolvApp />
          </div>
        )}

        {view === 'discover' && (
          <div>
            {title('How SOLVER works')}
            <p className="text-black/70 text-base leading-relaxed mb-6">
              sUSD is a dollar token on Robinhood Chain, an Ethereum layer 2 built on Arbitrum Orbit that
              uses ETH for gas.
            </p>
            <div className="space-y-4 mb-6">
              {card('1. Deposit USDG', 'Send USDG to the sUSD contract and receive the same amount of sUSD.')}
              {card('2. Use sUSD anywhere on Robinhood Chain', 'sUSD is a standard ERC-20 token, so you can hold it, send it, or use it in apps that accept it.')}
              {card(
                '3. Redeem any time',
                <>
                  Burn sUSD to get USDG back in one transaction. Backing is public: check the contract on{' '}
                  <a
                    href={ELYSIUM_MAINNET.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline underline-offset-2 text-black hover:text-black/70"
                  >
                    the Robinhood Chain explorer <ExternalLink className="w-3 h-3" />
                  </a>
                  .
                </>
              )}
            </div>
            {cta('Open the app', 'wallet')}
          </div>
        )}

        {view === 'commerce' && (
          <div>
            {title('sUSD for apps')}
            <p className="text-black/70 text-base leading-relaxed mb-6">
              sUSD is a plain ERC-20 on Robinhood Chain, so any app, merchant or treasury can accept, hold and pay
              it out with standard EVM tooling.
            </p>
            <div className="rounded-2xl bg-[#2B2644] p-6 text-white space-y-4 mb-8">
              <div>
                <h3 className="text-lg font-medium mb-1">Fast settlement</h3>
                <p className="text-sm text-white/65 leading-relaxed">
                  Payments confirm on Robinhood Chain in seconds, with gas paid in ETH.
                </p>
              </div>
              <div className="pt-4 border-t border-white/10">
                <h3 className="text-lg font-medium mb-1">Simple integration</h3>
                <p className="text-sm text-white/65 leading-relaxed">
                  Read balances with balanceOf, move funds with transfer, and let users redeem to USDG at the
                  contract. No SDK or API key is needed.
                </p>
              </div>
            </div>
            {cta('Open the app', 'wallet')}
          </div>
        )}

        {view === 'help' && (
          <div>
            {title('Help & FAQ')}
            <div className="space-y-4 mt-6">
              {FAQ_ITEMS.map((item) => (
                <React.Fragment key={item.q}>{card(item.q, item.a)}</React.Fragment>
              ))}
            </div>
          </div>
        )}

        {view === 'news' && (
          <div>
            {title('News')}
            <div className="space-y-4 mt-6">
              <div className="rounded-2xl bg-white p-5 border border-black/10">
                <p className="text-xs text-black/50 mb-1">July 1, 2026</p>
                <h3 className="text-base font-medium mb-1.5">Robinhood Chain mainnet is live</h3>
                <p className="text-sm text-black/65 leading-relaxed">
                  Robinhood opened Robinhood Chain mainnet (chain {ELYSIUM_MAINNET.chainIdDecimal}), the network
                  SOLVER runs on.
                </p>
              </div>
              <div className="rounded-2xl bg-white p-5 border border-black/10">
                <p className="text-xs text-black/50 mb-1">Staking</p>
                <h3 className="text-base font-medium mb-1.5">
                  {isStakingDeployed() ? 'Fixed-APR sUSD staking is live' : 'Fixed-APR sUSD staking is coming'}
                </h3>
                <p className="text-sm text-black/65 leading-relaxed">
                  Lock sUSD for 30 to 360 days and earn 5.6% to 26.2% APR in USDG, fully pre-funded from the reward pool.
                  SLVR token staking will follow with the same rates.
                </p>
              </div>
              <div className="rounded-2xl bg-white p-5 border border-black/10">
                <p className="text-xs text-black/50 mb-1">sUSD</p>
                <h3 className="text-base font-medium mb-1.5">
                  {isSolvDeployed() ? 'USDG deposits are open' : 'Contract launching soon'}
                </h3>
                <p className="text-sm text-black/65 leading-relaxed">
                  {isSolvDeployed()
                    ? 'The USDG-backed sUSD contract is live on Robinhood Chain mainnet.'
                    : 'The USDG-backed sUSD contract is being prepared for Robinhood Chain mainnet.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {view === 'terms' && (
          <div>
            {title('Terms of Service')}
            <div className="space-y-4 mt-6">
              {card(
                'Non-custodial interface',
                `SOLVER is a web interface for the sUSD smart contract on Robinhood Chain mainnet (chain ${ELYSIUM_MAINNET.chainIdDecimal}). You keep sole control of your keys and sign every transaction yourself.`
              )}
              {card(
                'Risks',
                'Blockchain transactions are irreversible. The contract is unaudited and depends on USDG and the Robinhood Chain network. Use it at your own risk and verify contract addresses before signing.'
              )}
              {card(
                'Staking',
                'Staking rewards are paid in USDG from a reward pool funded by the SOLVER team. Rates are fixed for each stake at the moment you stake and are only offered while the pool can fund them. sUSD itself does not pay interest, and nothing here is investment advice.'
              )}
            </div>
          </div>
        )}

        {view === 'privacy' && (
          <div>
            {title('Privacy Policy')}
            <div className="space-y-4 mt-6">
              {card(
                'What we collect',
                'This site has no accounts, cookies or analytics of its own. Your wallet address is only used in your browser to read balances and build transactions. Fonts are loaded from Google Fonts, and balance reads go to the public Robinhood Chain RPC.'
              )}
              {card(
                'Public blockchain data',
                'Addresses and transactions on Robinhood Chain are permanently public and visible on the Robinhood Chain explorer.'
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
