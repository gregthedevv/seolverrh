import React, { useState } from 'react';
import { XIcon, X_URL } from './components/XIcon';
import { ContractAddress } from './components/ContractAddress';
import { ArrowRight, ExternalLink, ShieldCheck } from 'lucide-react';
import { LogoIcon } from './components/LogoIcon';
import { SolvApp, ActionModal } from './components/ActionModal';
import type { ModalView } from './components/Navbar';
import { ELYSIUM_MAINNET, explorerAddress, formatApr, isSolvDeployed, isStakingDeployed, STAKE_TIERS } from './lib/elysiumRpc';
import { APP_URL, HOME_URL, routeHref, type Route } from './lib/appUrl';

// ------------------------------------------------------------ Page shell

export function PageShell({ active, children }: { active: Route; children: React.ReactNode }) {
  const [modal, setModal] = useState<ModalView>(null);
  const navLink = (route: Exclude<Route, 'site'>, label: string) => (
    <a
      href={routeHref(route)}
      aria-current={active === route ? 'page' : undefined}
      className={`px-3 py-2 rounded-full whitespace-nowrap ${
        active === route ? 'bg-black/5 text-black' : 'text-black/65 hover:text-black hover:bg-black/5'
      }`}
    >
      {label}
    </a>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-black flex flex-col">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px]"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(201,194,230,0.55) 0%, rgba(228,225,242,0.25) 55%, transparent 100%)',
        }}
      />

      <header className="relative z-10 px-5 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <a href={HOME_URL} className="flex items-center gap-2.5 shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black">
            <LogoIcon className="w-7 h-7 text-black" />
            <span className="text-xl font-medium tracking-tight">SOLVER</span>
          </a>
          <nav className="flex items-center gap-0.5 sm:gap-1 text-sm overflow-x-auto" aria-label="Pages">
            {navLink('stake', 'Stake')}
            {navLink('stats', 'Stats')}
            <span className="hidden sm:inline">{navLink('how', 'How it works')}</span>
            <span className="hidden sm:inline">{navLink('commerce', 'For apps')}</span>
            {active !== 'app' ? (
              <a href={APP_URL} className="ml-1 bg-black text-white font-medium px-4 py-2 rounded-full hover:bg-gray-800 whitespace-nowrap">
                Open App
              </a>
            ) : (
              navLink('app', 'App')
            )}
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1 px-5 sm:px-6 pt-4 pb-16">{children}</main>

      <footer className="relative z-10 border-t border-black/10 px-5 sm:px-6 py-6 text-sm text-black/55">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span>SOLVER · Elysium (chain {ELYSIUM_MAINNET.chainIdDecimal})</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {isSolvDeployed() && (
              <a href={explorerAddress(ELYSIUM_MAINNET.solvContract)} target="_blank" rel="noreferrer" className="hover:text-black">
                sUSD contract
              </a>
            )}
            <ContractAddress variant="footer" />
            <a href={X_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-black">
              <XIcon className="w-3.5 h-3.5" /> X
            </a>
            <button type="button" onClick={() => setModal('help')} className="hover:text-black cursor-pointer">
              FAQ
            </button>
            <button type="button" onClick={() => setModal('terms')} className="hover:text-black cursor-pointer">
              Terms
            </button>
            <button type="button" onClick={() => setModal('privacy')} className="hover:text-black cursor-pointer">
              Privacy
            </button>
            <a href={HOME_URL} className="inline-flex items-center gap-1 hover:text-black">
              Website <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </footer>

      <ActionModal view={modal} onClose={() => setModal(null)} onSwitchView={setModal} />
    </div>
  );
}

export const PageTitle = ({ title, lead }: { title: string; lead: string }) => (
  <>
    <h1 className="text-4xl sm:text-5xl font-medium leading-tight mb-3" style={{ letterSpacing: '-0.04em', textWrap: 'balance' } as React.CSSProperties}>
      {title}
    </h1>
    <p className="text-black/65 text-lg leading-relaxed mb-8 max-w-2xl">{lead}</p>
  </>
);

const OpenAppButton = ({ label = 'Open the app' }: { label?: string }) => (
  <a
    href={APP_URL}
    className="inline-flex items-center gap-3 bg-black text-white text-base font-medium pl-7 pr-2 py-2 rounded-full hover:bg-gray-800 transition-colors"
  >
    <span>{label}</span>
    <span className="bg-white rounded-full p-2 flex items-center justify-center">
      <ArrowRight className="w-4 h-4 text-black" />
    </span>
  </a>
);

const Card = ({ title, children, dark = false }: { title: string; children: React.ReactNode; dark?: boolean }) => (
  <div className={`rounded-2xl p-6 ${dark ? 'bg-[#2B2644] text-white' : 'bg-white border border-black/10'}`}>
    <h3 className="text-lg font-medium mb-1.5">{title}</h3>
    <div className={`text-[15px] leading-relaxed ${dark ? 'text-white/65' : 'text-black/65'}`}>{children}</div>
  </div>
);

// ------------------------------------------------------------------ /app

export default function AppPage() {
  return (
    <PageShell active="app">
      <div className="max-w-xl mx-auto">
        <PageTitle
          title="sUSD"
          lead="Deposit USDC, get sUSD 1:1, stake it for USDC rewards, and redeem back to USDC whenever you want."
        />
        <SolvApp />
      </div>
    </PageShell>
  );
}

// ---------------------------------------------------------------- /stake

function SolvStakeSoon() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#2B2644] text-white p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <p className="text-lg font-medium">Stake SLVR</p>
          <span className="text-xs font-medium bg-white/15 text-white rounded-full px-3 py-1">Coming soon</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Planned SLVR lock periods">
          {STAKE_TIERS.map((t) => (
            <div key={t.tier} className="rounded-xl px-2.5 py-2.5 bg-white/5 border border-white/15">
              <span className="block text-sm font-medium">{t.label}</span>
              <span className="block text-lg font-medium tabular-nums leading-tight text-emerald-300">{formatApr(t.aprBps)}</span>
              <span className="block text-xs text-white/55">APR</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-2xl font-medium text-white/25 tabular-nums select-none" aria-hidden="true">
          0.00 <span className="ml-auto text-sm text-white/30">SLVR</span>
        </div>
        <button
          type="button"
          disabled
          className="mt-3 w-full bg-white text-black text-base font-medium px-6 py-3 rounded-full opacity-50 cursor-not-allowed"
        >
          Coming soon
        </button>
      </div>
      <p className="rounded-2xl bg-white p-5 border border-black/10 text-sm text-black/65 leading-relaxed">
        SLVR staking will use the same lock periods and APRs as sUSD staking. The SLVR token is live, but its staking contract
        is not yet, so there is nothing to stake today. Rates are planned and will be confirmed at launch.
      </p>
    </div>
  );
}

export function StakePage() {
  const [asset, setAsset] = useState<'susd' | 'solv'>('susd');
  return (
    <PageShell active="stake">
      <div className="max-w-xl mx-auto">
        <PageTitle
          title={asset === 'susd' ? 'Stake sUSD' : 'Stake SLVR'}
          lead={
            asset === 'susd'
              ? 'Lock sUSD and earn a fixed APR in USDC: 5.6% for 30 days, 12.6% for 90 days, 19.3% for 180 days, 26.2% for 360 days. Claim rewards any time; your sUSD unlocks when the lock ends.'
              : 'SLVR token staking is coming soon, with the same lock periods and APRs as sUSD.'
          }
        />
        <div className="inline-flex items-center gap-1 p-1 bg-black/5 rounded-full mb-5" role="tablist" aria-label="Asset to stake">
          {([
            ['susd', 'sUSD', null],
            ['solv', 'SLVR', 'Soon'],
          ] as const).map(([id, label, badge]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={asset === id}
              onClick={() => setAsset(id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-full cursor-pointer transition-colors ${
                asset === id ? 'bg-white text-black shadow-sm' : 'text-black/60 hover:text-black'
              }`}
            >
              {label}
              {badge && <span className="text-[10px] uppercase tracking-wide bg-[#2B2644] text-white rounded-full px-1.5 py-0.5">{badge}</span>}
            </button>
          ))}
        </div>
        {asset === 'susd' ? <SolvApp mode="stake" /> : <SolvStakeSoon />}
        {asset === 'susd' && (
        <p className="text-sm text-black/55 mt-6">
          Need sUSD first?{' '}
          <a href={APP_URL} className="font-medium text-black underline underline-offset-2">
            Deposit USDC in the app
          </a>
          .
        </p>
        )}
      </div>
    </PageShell>
  );
}

// --------------------------------------------------------- /how-it-works

export function HowItWorksPage() {
  const steps = [
    {
      n: '1',
      title: 'Deposit USDC',
      body: 'Send canonical Elysium USDC to the sUSD contract and receive exactly the same amount of sUSD. First deposits ask for a USDC approval, then the deposit.',
    },
    {
      n: '2',
      title: 'Use or stake sUSD',
      body: 'sUSD is a standard ERC-20 on Elysium: hold it, send it, use it in apps that accept it, or lock it in staking to earn USDC rewards.',
    },
    {
      n: '3',
      title: 'Redeem any time',
      body: 'Burn sUSD and get the same amount of USDC back in one transaction. Redemptions cannot be paused by anyone, including the contract owner.',
    },
  ];

  return (
    <PageShell active="how">
      <div className="max-w-5xl mx-auto">
        <PageTitle
          title="How SOLVER works"
          lead="sUSD is a dollar token on Kinetiq’s Elysium, an Arbitrum Orbit layer 2 for Hyperliquid with about 100 ms blocks and HYPE gas. Every sUSD is backed 1:1 by USDC held in a public contract."
        />

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
          {steps.map((s) => (
            <li key={s.n} className="rounded-2xl bg-white border border-black/10 p-6">
              <span className="w-9 h-9 rounded-full bg-[#2B2644] text-white text-sm font-medium flex items-center justify-center mb-4">
                {s.n}
              </span>
              <h2 className="text-lg font-medium mb-1.5">{s.title}</h2>
              <p className="text-[15px] text-black/65 leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-12" aria-labelledby="stake-h">
          <div className="rounded-2xl bg-[#2B2644] text-white p-6 sm:p-8">
            <h2 id="stake-h" className="text-2xl font-medium mb-2" style={{ letterSpacing: '-0.02em' }}>
              Staking sUSD
            </h2>
            <p className="text-white/65 leading-relaxed mb-5">
              Lock sUSD and earn a fixed APR in USDC. Longer locks earn a higher rate. Rewards accrue every second and can be
              claimed any time; the sUSD unlocks when its lock ends.
              {!isStakingDeployed() && ' Staking opens soon.'}
            </p>
            <a href={routeHref('stake')} className="inline-flex items-center gap-1.5 text-sm font-medium bg-white text-black rounded-full px-4 py-2 mb-5 hover:bg-white/90">
              Go to staking <ArrowRight className="w-4 h-4" />
            </a>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STAKE_TIERS.map((t) => (
                <div key={t.tier} className="rounded-xl bg-white/10 px-3 py-3">
                  <p className="text-base font-medium">{t.label}</p>
                  <p className="text-lg font-medium text-emerald-300 tabular-nums">{formatApr(t.aprBps)}</p>
                  <p className="text-xs text-white/60">fixed APR</p>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-4">
            <Card title="Where rewards come from">
              The vault itself holds USDC and earns nothing. Staking rewards come from a USDC reward pool the team funds. When
              you stake, your full reward for the lock is reserved from that pool, so a stake is only accepted if it is fully
              paid for. If the pool runs low, new stakes have to wait until it is topped up.
            </Card>
            <Card title="What the owner can and cannot do">
              The owner can pause new deposits or new stakes and top up the reward pool. The owner cannot mint sUSD, cannot
              move users’ USDC, and cannot touch staked sUSD or USDC reserved for stakers’ rewards.
            </Card>
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-black/10 p-6 sm:p-8 mb-12" aria-labelledby="verify-h">
          <h2 id="verify-h" className="text-2xl font-medium mb-2 inline-flex items-center gap-2" style={{ letterSpacing: '-0.02em' }}>
            <ShieldCheck className="w-6 h-6" /> Verify it yourself
          </h2>
          <p className="text-black/65 leading-relaxed mb-4 max-w-2xl">
            Backing is public. Compare the USDC held by the contract with the sUSD supply on the Elysium explorer, or open
            the app to see both numbers live.
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            {isSolvDeployed() && (
              <a href={explorerAddress(ELYSIUM_MAINNET.solvContract)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-black/70">
                sUSD contract <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <a href={explorerAddress(ELYSIUM_MAINNET.usdcAddress)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-black/70">
              USDC on Elysium <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        <section className="rounded-2xl bg-amber-50 border border-amber-200/70 p-6 mb-12">
          <h2 className="text-lg font-medium mb-1.5">Risks</h2>
          <p className="text-[15px] text-black/70 leading-relaxed">
            Smart contract bugs, issues with USDC, and issues with the Elysium network or its bridge to HyperEVM could cause
            losses. The contracts have not been independently audited yet. Only deposit what you can afford to lose.
          </p>
        </section>

        <OpenAppButton />
      </div>
    </PageShell>
  );
}

// ------------------------------------------------------------ /commerce

export function CommercePage() {
  const solv = isSolvDeployed() ? ELYSIUM_MAINNET.solvContract : 'Coming soon';
  const rows: [string, string][] = [
    ['Network', `Elysium · chain ${ELYSIUM_MAINNET.chainIdDecimal}`],
    ['RPC', ELYSIUM_MAINNET.rpcUrl],
    ['sUSD contract', solv],
    ['Backing asset', `USDC ${ELYSIUM_MAINNET.usdcAddress}`],
    ['Decimals', 'Same as USDC (6)'],
  ];

  return (
    <PageShell active="commerce">
      <div className="max-w-5xl mx-auto">
        <PageTitle
          title="sUSD for apps and businesses"
          lead="sUSD is a plain ERC-20 on Elysium, so any app, merchant or treasury can accept, hold and pay it out with standard EVM tooling. No SDK or API key needed."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
          <Card title="Fast settlement" dark>
            Payments settle in Elysium blocks of about 100 ms, with gas paid in HYPE, usually a fraction of a cent.
          </Card>
          <Card title="Always redeemable" dark>
            Anyone holding sUSD can turn it back into the same amount of USDC at the contract, at any time.
          </Card>
          <Card title="Transparent backing" dark>
            The USDC behind every sUSD sits in a public contract, so your users can check it themselves.
          </Card>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-12" aria-labelledby="integrate-h">
          <div className="rounded-2xl bg-white border border-black/10 p-6 sm:p-8">
            <h2 id="integrate-h" className="text-2xl font-medium mb-4" style={{ letterSpacing: '-0.02em' }}>
              Integration details
            </h2>
            <dl className="text-sm divide-y divide-black/10">
              {rows.map(([k, v]) => (
                <div key={k} className="py-2.5 grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3">
                  <dt className="text-black/55">{k}</dt>
                  <dd className="font-medium break-all">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="rounded-2xl bg-[#1d1a2e] text-white p-6 sm:p-8 min-w-0">
            <h2 className="text-lg font-medium mb-3">Common calls</h2>
            <pre className="text-[13px] leading-relaxed text-white/80 overflow-x-auto">
{`// read a balance
balanceOf(address) → uint256

// pay someone
transfer(address to, uint256 amount)

// accept a payment (after the payer approves)
transferFrom(address from, address to, uint256 amount)

// let a user cash out to USDC
redeem(uint256 amount)        // to the caller
redeemTo(uint256 amount, address receiver)

// mint sUSD from USDC (approve USDC first)
deposit(uint256 amount)
depositTo(uint256 amount, address receiver)`}
            </pre>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-4">
          <OpenAppButton />
          <a href={routeHref('how')} className="inline-flex items-center gap-1.5 text-base font-medium hover:text-black/70">
            How it works <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </PageShell>
  );
}
