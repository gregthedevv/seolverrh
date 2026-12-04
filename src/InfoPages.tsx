import React from 'react';
import { SLVR_CA } from './components/ContractAddress';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { PageShell, PageTitle } from './AppPage';
import {
  ELYSIUM_MAINNET,
  explorerAddress,
  formatApr,
  isSolvDeployed,
  isStakingDeployed,
  STAKE_TIERS,
} from './lib/elysiumRpc';
import { APP_URL, routeHref } from './lib/appUrl';

// ------------------------------------------------------------ building blocks

const SectionNav = ({ items }: { items: [string, string][] }) => (
  <nav aria-label="On this page" className="flex gap-2 overflow-x-auto pb-2 mb-10 -mx-1 px-1">
    {items.map(([id, label]) => (
      <a
        key={id}
        href={`#${id}`}
        onClick={(e) => {
          e.preventDefault();
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        className="flex-none text-sm font-medium bg-white border border-black/10 rounded-full px-4 py-2 hover:border-black/25 whitespace-nowrap"
      >
        {label}
      </a>
    ))}
  </nav>
);

const Section = ({ id, title, lead, children }: { id: string; title: string; lead?: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-6 mb-14">
    <h2 className="text-2xl sm:text-3xl font-medium mb-2" style={{ letterSpacing: '-0.03em' }}>
      {title}
    </h2>
    {lead && <p className="text-black/65 leading-relaxed mb-6 max-w-2xl">{lead}</p>}
    {children}
  </section>
);

const Grid = ({ children, cols = 3 }: { children: React.ReactNode; cols?: 2 | 3 }) => (
  <div className={`grid grid-cols-1 sm:grid-cols-2 ${cols === 3 ? 'lg:grid-cols-3' : ''} gap-4`}>{children}</div>
);

const Item = ({ title, children, dark = false, tag }: { title: string; children: React.ReactNode; dark?: boolean; tag?: string }) => (
  <div className={`rounded-2xl p-6 ${dark ? 'bg-[#2B2644] text-white' : 'bg-white border border-black/10'}`}>
    <div className="flex items-start justify-between gap-3 mb-1.5">
      <h3 className="text-lg font-medium">{title}</h3>
      {tag && (
        <span className={`text-[11px] font-medium rounded-full px-2.5 py-1 whitespace-nowrap ${dark ? 'bg-white/15' : 'bg-black/5 text-black/60'}`}>
          {tag}
        </span>
      )}
    </div>
    <div className={`text-[15px] leading-relaxed ${dark ? 'text-white/65' : 'text-black/65'}`}>{children}</div>
  </div>
);

const Ext = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium underline underline-offset-2 break-all">
    {children}
    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
  </a>
);

const Rows = ({ rows }: { rows: [string, React.ReactNode][] }) => (
  <dl className="rounded-2xl bg-white border border-black/10 divide-y divide-black/10 text-sm">
    {rows.map(([k, v]) => (
      <div key={k} className="grid grid-cols-1 sm:grid-cols-[12rem_minmax(0,1fr)] gap-1 sm:gap-4 px-5 py-3.5 min-w-0">
        <dt className="text-black/55">{k}</dt>
        <dd className="font-medium min-w-0 [overflow-wrap:anywhere]">{v}</dd>
      </div>
    ))}
  </dl>
);

const Cta = () => (
  <div className="rounded-3xl bg-[#2B2644] text-white p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
    <div>
      <p className="text-2xl font-medium" style={{ letterSpacing: '-0.02em' }}>
        Ready to try SOLVER?
      </p>
      <p className="text-white/65 mt-1">Deposit USDC, get sUSD 1:1, and stake it for a fixed APR.</p>
    </div>
    <a href={APP_URL} className="inline-flex items-center gap-3 bg-white text-black font-medium pl-7 pr-2 py-2 rounded-full hover:bg-white/90 self-start sm:self-auto">
      Open the app
      <span className="bg-black rounded-full p-2 flex">
        <ArrowRight className="w-4 h-4 text-white" />
      </span>
    </a>
  </div>
);

// ------------------------------------------------------------------ /features

export function FeaturesPage() {
  return (
    <PageShell active="features">
      <div className="max-w-5xl mx-auto">
        <PageTitle
          title="Everything SOLVER does"
          lead="A USDC-backed dollar token on Elysium with fixed-APR staking, live on-chain proof of backing, and a small, readable set of contracts. Here is every feature, how it works and what its limits are."
        />
        <SectionNav
          items={[
            ['vault', 'Dollar vault'],
            ['staking', 'Staking'],
            ['solv', 'SLVR'],
            ['wallet', 'Wallet & app'],
            ['transparency', 'Transparency'],
            ['safety', 'Safety & control'],
            ['costs', 'Costs'],
            ['builders', 'For builders'],
          ]}
        />

        <Section
          id="vault"
          title="Dollar vault"
          lead="The core of SOLVER: a smart contract that holds USDC and issues sUSD one-for-one."
        >
          <Grid>
            <Item title="Deposit" dark>
              Send canonical Elysium USDC to the vault and receive exactly the same amount of sUSD. Your first deposit asks
              for a USDC approval, then the deposit.
            </Item>
            <Item title="Redeem any time" dark>
              Burn sUSD and receive the same amount of USDC in one transaction. Redemptions can never be paused by anyone,
              including the owner.
            </Item>
            <Item title="Send" dark>
              sUSD is a standard ERC-20 token. Send it to any Elysium address straight from the app, or hold it like any
              other token.
            </Item>
            <Item title="1:1 backing">
              sUSD is only created when USDC comes in. There is no owner mint and no way to create sUSD out of thin air.
            </Item>
            <Item title="Same decimals as USDC">
              sUSD uses USDC’s decimals (6), so 1 sUSD always corresponds to exactly 1 USDC unit for unit.
            </Item>
            <Item title="No yield on the vault">
              The vault does not lend or invest your USDC; it simply holds it. Rewards come only from staking (below).
            </Item>
          </Grid>
        </Section>

        <Section
          id="staking"
          title="Fixed-APR staking"
          lead="Lock sUSD for a fixed period and earn USDC at a fixed rate. Your full reward is set the moment you stake."
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {STAKE_TIERS.map((t) => (
              <div key={t.tier} className="rounded-2xl bg-[#2B2644] text-white p-5">
                <p className="text-sm text-white/65">{t.label}</p>
                <p className="text-3xl font-medium tabular-nums text-emerald-300" style={{ letterSpacing: '-0.02em' }}>
                  {formatApr(t.aprBps)}
                </p>
                <p className="text-xs text-white/55">fixed APR, paid in USDC</p>
              </div>
            ))}
          </div>
          <Grid>
            <Item title="Reward fixed at stake time">
              Reward = amount × APR × lock days ÷ 365. Example: 1,000 sUSD for 360 days at 26.2% earns about 258.41 USDC. The
              app shows the exact amount before you confirm.
            </Item>
            <Item title="Every stake is pre-funded">
              A stake is only accepted if the reward pool already holds enough unreserved USDC to pay its full reward. That
              USDC is reserved for you and the owner cannot take it back.
            </Item>
            <Item title="Claim any time">
              Rewards accrue every second. Claim whatever has accrued whenever you like, across all your stakes, in one
              transaction.
            </Item>
            <Item title="Withdraw after unlock">
              When a lock ends, withdraw your sUSD; any reward you have not claimed yet is paid in the same transaction.
            </Item>
            <Item title="Many stakes per wallet">
              Each stake is a separate position with its own lock, rate and unlock date, listed in the app.
            </Item>
            <Item title="When the pool runs low">
              If the pool cannot cover a new stake, the app tells you how much it can cover. Existing stakes are never
              affected.
            </Item>
          </Grid>
          {!isStakingDeployed() && <p className="text-sm text-black/55 mt-4">Staking opens soon.</p>}
        </Section>

        <Section id="solv" title="SLVR token staking" lead="Coming soon.">
          <Item title="Same locks, same rates" tag="Soon">
            SLVR staking is planned with the same lock periods and APRs as sUSD staking. The SLVR token is live; its staking
            contract is not live yet, and the rates will be confirmed at launch.
          </Item>
        </Section>

        <Section id="wallet" title="Wallet & app" lead="A focused web app that works with the browser wallet you already use.">
          <Grid>
            <Item title="Two-step connect">
              Approve the connection, then sign a free message that proves you control the wallet. No gas, no transaction,
              and no automatic reconnects.
            </Item>
            <Item title="Automatic network setup">
              The app adds Elysium (chain {ELYSIUM_MAINNET.chainIdDecimal}) to your wallet and switches to it for you.
            </Item>
            <Item title="Add sUSD to your wallet">One tap shows sUSD in your wallet’s token list.</Item>
            <Item title="Getting-started guide">
              New to Elysium? The app walks you through getting HYPE for gas and bringing USDC over, with a warning about fake
              bridges.
            </Item>
            <Item title="Live balances">HYPE, USDC and sUSD balances read straight from the chain, with a refresh button.</Item>
            <Item title="Reliable reads">
              Contract reads are bundled into a single Multicall request and retried automatically when the public RPC is busy.
            </Item>
          </Grid>
        </Section>

        <Section id="transparency" title="Transparency" lead="Don’t trust the website; check the chain.">
          <Grid>
            <Item title="On-chain backing panel">
              The app shows USDC held by the vault next to sUSD supply, read live from the contracts.
            </Item>
            <Item title="Stats page">
              <a href={routeHref('stats')} className="font-medium underline underline-offset-2">
                Stats
              </a>{' '}
              shows total value locked, backing ratio, sUSD staked, rewards reserved for stakers and the unreserved pool.
            </Item>
          </Grid>
        </Section>

        <Section id="safety" title="Safety & control" lead="What the owner can do, what nobody can do, and the risks you take.">
          <Grid cols={2}>
            <Item title="The owner can">
              <ul className="list-disc pl-5 space-y-1">
                <li>Pause new deposits (redemptions keep working).</li>
                <li>Pause new stakes (claims and withdrawals keep working).</li>
                <li>Top up the staking reward pool.</li>
                <li>Withdraw only USDC that is not reserved for stakers.</li>
                <li>Transfer ownership in two steps (e.g. to a Safe multisig).</li>
              </ul>
            </Item>
            <Item title="Nobody can">
              <ul className="list-disc pl-5 space-y-1">
                <li>Mint sUSD without depositing USDC.</li>
                <li>Move users’ USDC out of the vault.</li>
                <li>Pause redemptions, reward claims or unlocked withdrawals.</li>
                <li>Touch staked sUSD or USDC reserved for stakers.</li>
              </ul>
            </Item>
          </Grid>
          <div className="rounded-2xl bg-amber-50 border border-amber-200/70 p-6 mt-4 text-[15px] text-black/70 leading-relaxed">
            <p className="font-medium text-black mb-1">Risks</p>
            The contracts have not been independently audited. SOLVER also depends on USDC and on the Elysium network and
            its bridge to HyperEVM. Bugs or failures in any of these could cause losses. Only deposit what you can afford to
            lose.
          </div>
        </Section>

        <Section id="costs" title="Costs">
          <Rows
            rows={[
              ['Protocol fees', 'None: deposits, redemptions, transfers and staking are free at the contract level.'],
              ['Network gas', 'Paid in HYPE on Elysium, typically a tiny fraction of a cent per transaction.'],
              ['Minimums', 'None for deposits; a stake must be large enough to earn at least one USDC unit.'],
            ]}
          />
        </Section>

        <Section id="builders" title="For builders">
          <p className="text-black/65 leading-relaxed mb-4 max-w-2xl">
            sUSD is a plain ERC-20, so apps, merchants and treasuries can integrate it with standard EVM tooling. No SDK or
            API key is needed.
          </p>
          <a href={routeHref('commerce')} className="inline-flex items-center gap-1.5 font-medium hover:text-black/70">
            Integration details <ArrowRight className="w-4 h-4" />
          </a>
        </Section>

        <Cta />
      </div>
    </PageShell>
  );
}

// ----------------------------------------------------------------- /ecosystem

export function EcosystemPage() {
  const contracts: [string, React.ReactNode][] = [
    [
      'sUSD (on-chain name “USD Solv”)',
      isSolvDeployed() ? <Ext href={explorerAddress(ELYSIUM_MAINNET.solvContract)}>{ELYSIUM_MAINNET.solvContract}</Ext> : 'Coming soon',
    ],
    [
      'sUSD staking',
      isStakingDeployed() ? (
        <Ext href={explorerAddress(ELYSIUM_MAINNET.stakingContract)}>{ELYSIUM_MAINNET.stakingContract}</Ext>
      ) : (
        'Coming soon'
      ),
    ],
    ['SLVR token', <Ext href={explorerAddress(SLVR_CA)}>{SLVR_CA}</Ext>],
    ['USDC (backing asset)', <Ext href={explorerAddress(ELYSIUM_MAINNET.usdcAddress)}>{ELYSIUM_MAINNET.usdcAddress}</Ext>],
    ['Multicall3', <Ext href={explorerAddress('0xcA11bde05977b3631167028862bE2a173976CA11')}>0xcA11bde05977b3631167028862bE2a173976CA11</Ext>],
  ];

  return (
    <PageShell active="ecosystem">
      <div className="max-w-5xl mx-auto">
        <PageTitle
          title="The SOLVER ecosystem"
          lead="SOLVER lives on Elysium, Kinetiq’s layer 2 for Hyperliquid, and is backed by canonical USDC. Here is the network it runs on, the pieces it depends on, and how to get connected."
        />
        <SectionNav
          items={[
            ['elysium', 'Elysium'],
            ['usdc', 'USDC'],
            ['bridge', 'Getting funds in'],
            ['infra', 'Infrastructure'],
            ['wallets', 'Wallets'],
            ['contracts', 'Contracts'],
          ]}
        />

        <Section
          id="elysium"
          title="Elysium network"
          lead="An Arbitrum Orbit chain built by Kinetiq that settles to HyperEVM, runs alongside HyperCore, and uses HYPE for gas. Public mainnet opened on November 9, 2026."
        >
          <Rows
            rows={[
              ['Chain ID', `${ELYSIUM_MAINNET.chainIdDecimal} (${ELYSIUM_MAINNET.chainIdHex})`],
              ['Gas token', 'HYPE (18 decimals), bridged 1:1 from HyperEVM'],
              ['Block time', 'About 100 ms'],
              ['Settlement', ELYSIUM_MAINNET.settlementChain],
              ['Public RPC', ELYSIUM_MAINNET.rpcUrl],
              ['Explorer', <Ext href={ELYSIUM_MAINNET.explorerUrl}>elysium.kinetiq.xyz</Ext>],
              ['Builder', 'Kinetiq (also behind kHYPE liquid staking)'],
            ]}
          />
          <p className="text-sm text-black/55 mt-3">
            Not to be confused with the older, unrelated “Elysium” chain from Vulcan Forged (chain IDs 1338/1339). Always check
            for chain ID {ELYSIUM_MAINNET.chainIdDecimal}.
          </p>
        </Section>

        <Section
          id="usdc"
          title="USDC: the backing asset"
          lead="Every sUSD is backed by canonical USDC on Elysium. USDC brought onto Elysium through the canonical bridge stays backed on HyperEVM."
        >
          <Grid cols={2}>
            <Item title="Use the canonical USDC" dark>
              Only <span className="font-medium text-white break-all">{ELYSIUM_MAINNET.usdcAddress}</span> works with SOLVER.
              Look-alike tokens exist, so check the address before you bridge or swap.
            </Item>
            <Item title="Why USDC">
              USDC is a widely used dollar stablecoin, and on Elysium it arrives through the official canonical bridge from
              HyperEVM, so one token address covers everyone.
            </Item>
          </Grid>
        </Section>

        <Section id="bridge" title="Getting funds into Elysium" lead="You need a little HYPE for gas and USDC to deposit.">
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              ['Have HYPE and USDC on HyperEVM', 'Withdraw from an exchange or move them from HyperCore to HyperEVM.'],
              ['Bridge to Elysium', 'Use the official Kinetiq bridge linked from elysium.kinetiq.xyz. HYPE moves 1:1 and becomes your gas.'],
              ['Deposit in SOLVER', 'Open the app, deposit USDC and receive sUSD 1:1.'],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-2xl bg-white border border-black/10 p-6">
                <span className="w-8 h-8 rounded-full bg-[#2B2644] text-white text-sm font-medium flex items-center justify-center mb-3">{i + 1}</span>
                <p className="font-medium mb-1">{t}</p>
                <p className="text-[15px] text-black/65 leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
          <div className="rounded-2xl bg-amber-50 border border-amber-200/70 p-5 mt-4 text-sm text-black/70 leading-relaxed">
            Fake Elysium bridges and phishing RPCs appear around every launch. Only use links from Kinetiq’s official site, and
            check the address bar before you connect your wallet. Withdrawals from Elysium back to HyperEVM take a waiting
            period; they are not instant.
          </div>
        </Section>

        <Section id="infra" title="Infrastructure" lead="The building blocks SOLVER relies on.">
          <Grid>
            <Item title="Conduit">Operates the Elysium network and its public RPC.</Item>
            <Item title="Alchemy">Elysium’s primary RPC provider, for apps that need higher rate limits.</Item>
            <Item title="Arbitrum Orbit">The rollup stack Elysium is built on, so standard EVM tools work unchanged.</Item>
            <Item title="Blockscout explorer">Look up every transaction, contract and balance at elysium.kinetiq.xyz.</Item>
            <Item title="Multicall3">Lets the app read many values in one request, keeping it fast and within rate limits.</Item>
            <Item title="Safe">Safe multisig contracts are deployed on Elysium, so contract ownership can be shared across signers.</Item>
          </Grid>
          <p className="text-sm text-black/55 mt-4">
            These are the tools and networks SOLVER uses. Listing them does not imply a partnership or endorsement.
          </p>
        </Section>

        <Section id="wallets" title="Wallets" lead="Any EVM browser wallet that can add a custom network works.">
          <Grid cols={2}>
            <Item title="Desktop">MetaMask, Rabby or any injected EVM wallet in Chrome, Brave, Edge or Firefox.</Item>
            <Item title="Mobile">
              Open the site inside your wallet app’s built-in browser (for example the Browser tab in MetaMask Mobile), then
              connect.
            </Item>
          </Grid>
        </Section>

        <Section id="contracts" title="Contracts">
          <Rows rows={contracts} />
        </Section>

        <Cta />
      </div>
    </PageShell>
  );
}
