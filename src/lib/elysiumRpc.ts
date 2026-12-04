// On-chain helpers for sUSD on Robinhood Chain mainnet.
// Network facts: chain 4663 (0x1237), ETH gas, Arbitrum Orbit L2 settling to Ethereum.
// USDG (backing asset) address is from https://docs.robinhood.com/chain/contracts
// Note: the constant keeps its historical name ELYSIUM_MAINNET; it now describes Robinhood Chain.

export const ELYSIUM_MAINNET = {
  chainIdDecimal: 4663,
  chainIdHex: '0x1237',
  chainName: 'Robinhood Chain',
  nativeCurrency: {
    name: 'Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrl:
    (import.meta.env.VITE_ELYSIUM_RPC_URL as string | undefined)?.trim() ||
    'https://rpc.mainnet.chain.robinhood.com',
  explorerUrl: 'https://robinhoodchain.blockscout.com',
  settlementChain: 'Ethereum (Chain ID 1)',
  // USDG (Global Dollar, Paxos), 6 decimals. Field name kept for compatibility.
  usdcAddress: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168',
  solvContract:
    (import.meta.env.VITE_USD_SOLV_CONTRACT as string | undefined)?.trim() || '',
  stakingContract:
    (import.meta.env.VITE_SOLV_STAKING_CONTRACT as string | undefined)?.trim() || '',
} as const;

export const explorerTx = (hash: string) => `${ELYSIUM_MAINNET.explorerUrl}/tx/${hash}`;
export const explorerAddress = (addr: string) =>
  `${ELYSIUM_MAINNET.explorerUrl}/address/${addr}`;

export function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim());
}

export const isSolvDeployed = () => isValidEvmAddress(ELYSIUM_MAINNET.solvContract);
export const isStakingDeployed = () =>
  isSolvDeployed() && isValidEvmAddress(ELYSIUM_MAINNET.stakingContract);

// ---------------------------------------------------------------- units

export function parseUnits(amountStr: string, decimals: number): bigint {
  const cleaned = amountStr.trim().replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error('Enter a valid amount.');
  }
  const [wholePart, fracPart = ''] = cleaned.split('.');
  if (fracPart.length > decimals) {
    throw new Error(`Maximum ${decimals} decimal places.`);
  }
  const raw =
    BigInt(wholePart) * 10n ** BigInt(decimals) +
    BigInt(fracPart.padEnd(decimals, '0') || '0');
  if (raw <= 0n) throw new Error('Amount must be greater than zero.');
  return raw;
}

export function formatUnits(value: bigint, decimals: number, maxFractionDigits = 4): string {
  const divisor = 10n ** BigInt(decimals);
  const whole = value / divisor;
  const remainder = value % divisor;
  const wholeStr = whole.toLocaleString('en-US');
  if (remainder === 0n || maxFractionDigits <= 0) return wholeStr;
  const frac = remainder
    .toString()
    .padStart(decimals, '0')
    .slice(0, maxFractionDigits)
    .replace(/0+$/, '');
  return frac ? `${wholeStr}.${frac}` : wholeStr;
}

/** Plain decimal string (no thousands separators) for filling inputs. */
export function toInputString(value: bigint, decimals: number): string {
  const divisor = 10n ** BigInt(decimals);
  const whole = value / divisor;
  const frac = (value % divisor).toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
}

// ------------------------------------------------------------- encoding

const word = (hexNoPrefix: string) => hexNoPrefix.padStart(64, '0');
const addrWord = (addr: string) => word(addr.trim().slice(2).toLowerCase());
const uintWord = (v: bigint) => word(v.toString(16));

export const SELECTORS = {
  balanceOf: '0x70a08231',
  allowance: '0xdd62ed3e',
  decimals: '0x313ce567',
  totalSupply: '0x18160ddd',
  transfer: '0xa9059cbb',
  approve: '0x095ea7b3',
  deposit: '0xb6b55f25',
  redeem: '0xdb006a75',
  depositsPaused: '0x60da3e83',
  totalAssets: '0x01e1d114',
  // SolvStaking
  stake: '0x10087fb1',
  withdraw: '0x2e1a7d4d',
  getReward: '0x3d18b912',
  earned: '0x008cc262',
  positionCount: '0x42fd3880',
  positionOf: '0xa3fd0d99',
  totalStaked: '0x817b1cd2',
  totalRewardDebt: '0x83bb3877',
  availableRewards: '0x879d9090',
  stakingPaused: '0xbbb781cc',
  // Owner
  owner: '0x8da5cb5b',
  setDepositsPaused: '0x1c481e2d',
  setStakingPaused: '0x15b31bbb',
  fundRewards: '0x93707a19',
  withdrawUnreserved: '0x9ee97c97',
} as const;

export const encode = {
  balanceOf: (holder: string) => SELECTORS.balanceOf + addrWord(holder),
  allowance: (owner: string, spender: string) =>
    SELECTORS.allowance + addrWord(owner) + addrWord(spender),
  transfer: (to: string, amount: bigint) =>
    SELECTORS.transfer + addrWord(to) + uintWord(amount),
  approve: (spender: string, amount: bigint) =>
    SELECTORS.approve + addrWord(spender) + uintWord(amount),
  deposit: (amount: bigint) => SELECTORS.deposit + uintWord(amount),
  redeem: (amount: bigint) => SELECTORS.redeem + uintWord(amount),
  stake: (amount: bigint, tier: number) =>
    SELECTORS.stake + uintWord(amount) + uintWord(BigInt(tier)),
  withdraw: (id: number) => SELECTORS.withdraw + uintWord(BigInt(id)),
  getReward: () => SELECTORS.getReward,
  setDepositsPaused: (paused: boolean) => SELECTORS.setDepositsPaused + uintWord(paused ? 1n : 0n),
  setStakingPaused: (paused: boolean) => SELECTORS.setStakingPaused + uintWord(paused ? 1n : 0n),
  fundRewards: (amount: bigint) => SELECTORS.fundRewards + uintWord(amount),
  withdrawUnreserved: (to: string, amount: bigint) => SELECTORS.withdrawUnreserved + addrWord(to) + uintWord(amount),
};

// ------------------------------------------------------------------ RPC

export interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

// When a WalletConnect session is active it replaces the injected wallet.
let externalProvider: Eip1193Provider | null = null;
export function setExternalProvider(provider: Eip1193Provider | null) {
  externalProvider = provider;
}
export const hasBrowserWallet = () => !!(window as unknown as { ethereum?: Eip1193Provider }).ethereum;
export const isUsingWalletConnect = () => externalProvider !== null;

export const getInjectedProvider = (): Eip1193Provider | undefined =>
  externalProvider ?? (window as unknown as { ethereum?: Eip1193Provider }).ethereum;

// When the connected wallet is on Robinhood Chain, reads can fall back to it if the
// public RPC is unreachable or rate-limited.
let fallbackProvider: Eip1193Provider | null = null;
export function setReadFallback(provider: Eip1193Provider | null) {
  fallbackProvider = provider;
}

async function rpcCall<T>(method: string, params: unknown[] = []): Promise<T> {
  try {
    return await publicRpcCall<T>(method, params);
  } catch (err) {
    if (!fallbackProvider || (err as { nodeError?: boolean }).nodeError) throw err;
    return (await fallbackProvider.request({ method, params })) as T;
  }
}

// Public RPC endpoints rate-limit bursts (HTTP 429). Calls made in the same
// tick are coalesced into one JSON-RPC batch request, and 429s / network
// errors are retried with backoff before surfacing to the UI.

interface Pending {
  id: number;
  method: string;
  params: unknown[];
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
}

const MAX_BATCH = 40;
const RETRY_DELAYS = [500, 1200, 2500, 5000];
let queue: Pending[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let nextId = 1;
let batchUnsupported = false;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class RpcHttpError extends Error {
  constructor(public status: number) {
    super(status === 429 ? 'The Robinhood Chain RPC is busy (rate limited). Please try again in a moment.' : `Robinhood Chain RPC HTTP ${status}`);
  }
}

async function postWithRetry(body: unknown): Promise<unknown> {
  let lastErr: Error = new Error('Robinhood Chain RPC unreachable');
  for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
    try {
      const response = await fetch(ELYSIUM_MAINNET.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (response.status === 429 || response.status >= 500) throw new RpcHttpError(response.status);
      if (!response.ok) {
        const err = new RpcHttpError(response.status);
        (err as Error & { fatal?: boolean }).fatal = true;
        throw err;
      }
      return await response.json();
    } catch (err) {
      lastErr = err as Error;
      if ((err as { fatal?: boolean }).fatal || attempt === RETRY_DELAYS.length) break;
      await sleep(RETRY_DELAYS[attempt] + Math.random() * 300);
    }
  }
  throw lastErr;
}

type RpcReply = { id?: number; result?: unknown; error?: { message?: string } };

const isRateLimit = (msg?: string) => !!msg && /rate.?limit|too many requests|429/i.test(msg);

function settle(p: Pending, reply: RpcReply | undefined) {
  if (!reply) return p.reject(new Error('Empty response from Robinhood Chain RPC'));
  if (reply.error) {
    const msg = reply.error.message || 'Robinhood Chain RPC error';
    if (isRateLimit(msg)) return p.reject(new Error('The Robinhood Chain RPC is busy (rate limited). Tap refresh in a moment.'));
    // A real answer from the node (e.g. revert, range too large): don't
    // retry it through the wallet, the wallet would only hide the reason.
    const err = new Error(msg) as Error & { nodeError?: boolean };
    err.nodeError = true;
    return p.reject(err);
  }
  if (reply.result === undefined) return p.reject(new Error('Empty response from Robinhood Chain RPC'));
  p.resolve(reply.result);
}

/** Send items as one JSON-RPC batch; retry items that come back rate-limited. */
async function sendBatch(items: Pending[]) {
  let pendingItems = items;
  for (let attempt = 0; pendingItems.length; attempt++) {
    let replies: RpcReply[];
    try {
      if (pendingItems.length === 1 || batchUnsupported) {
        replies = [];
        for (const p of pendingItems) {
          replies.push((await postWithRetry({ jsonrpc: '2.0', id: p.id, method: p.method, params: p.params })) as RpcReply);
        }
      } else {
        const raw = await postWithRetry(pendingItems.map((p) => ({ jsonrpc: '2.0', id: p.id, method: p.method, params: p.params })));
        if (!Array.isArray(raw)) {
          batchUnsupported = true;
          continue;
        }
        replies = raw as RpcReply[];
      }
    } catch (err) {
      pendingItems.forEach((p) => p.reject(err as Error));
      return;
    }
    const byId = new Map(replies.map((r) => [r.id, r]));
    const retry: Pending[] = [];
    for (const p of pendingItems) {
      const r = byId.get(p.id);
      if (r?.error && isRateLimit(r.error.message) && attempt < RETRY_DELAYS.length) retry.push(p);
      else settle(p, r);
    }
    pendingItems = retry;
    if (retry.length) await sleep(RETRY_DELAYS[attempt] + Math.random() * 300);
  }
}

// ---- Multicall3: many eth_calls -> one eth_call
// Standard Multicall3 address. If it is missing or fails on this chain, calls fall back to plain batches.
const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11';
let multicallBroken = false;

const strip = (h: string) => (h.startsWith('0x') ? h.slice(2) : h);
const w32 = (n: number | bigint) => BigInt(n).toString(16).padStart(64, '0');

function encodeAggregate3(calls: { to: string; data: string }[]): string {
  // aggregate3((address target, bool allowFailure, bytes callData)[])
  const tuples = calls.map(({ to, data }) => {
    const d = strip(data);
    const len = d.length / 2;
    const padded = d.padEnd(Math.ceil(len / 32) * 64, '0');
    return strip(to).toLowerCase().padStart(64, '0') + w32(1) + w32(0x60) + w32(len) + padded;
  });
  let offset = calls.length * 32;
  const heads = tuples.map((t) => {
    const h = w32(offset);
    offset += t.length / 2;
    return h;
  });
  return '0x82ad56cb' + w32(0x20) + w32(calls.length) + heads.join('') + tuples.join('');
}

function decodeAggregate3(hex: string): { ok: boolean; data: string }[] {
  const h = strip(hex);
  const word = (byteOffset: number) => BigInt('0x' + h.slice(byteOffset * 2, byteOffset * 2 + 64));
  const arr = Number(word(0));
  const n = Number(word(arr));
  const base = arr + 32;
  const out: { ok: boolean; data: string }[] = [];
  for (let i = 0; i < n; i++) {
    const t = base + Number(word(base + i * 32));
    const ok = word(t) !== 0n;
    const bytesAt = t + Number(word(t + 32));
    const len = Number(word(bytesAt));
    out.push({ ok, data: '0x' + h.slice((bytesAt + 32) * 2, (bytesAt + 32 + len) * 2) });
  }
  return out;
}

const isPlainEthCall = (p: Pending) => {
  if (p.method !== 'eth_call') return false;
  const [tx, tag] = p.params as [{ to?: string; from?: string; value?: string }, string];
  return !!tx?.to && !tx.from && !tx.value && tag === 'latest';
};

async function flush() {
  flushTimer = null;
  const items = queue;
  queue = [];
  const calls = multicallBroken ? [] : items.filter(isPlainEthCall);
  const others = items.filter((p) => !calls.includes(p));

  if (calls.length >= 2) {
    for (let i = 0; i < calls.length; i += MAX_BATCH) {
      const chunk = calls.slice(i, i + MAX_BATCH);
      const data = encodeAggregate3(chunk.map((p) => p.params[0] as { to: string; data: string }));
      const agg: Pending = {
        id: nextId++,
        method: 'eth_call',
        params: [{ to: MULTICALL3, data }, 'latest'],
        resolve: (raw) => {
          try {
            const results = decodeAggregate3(raw as string);
            chunk.forEach((p, k) => {
              const r = results[k];
              if (r && r.ok) p.resolve(r.data);
              else p.reject(new Error('execution reverted'));
            });
          } catch {
            multicallBroken = true;
            others.push(...chunk);
          }
        },
        reject: (err) => {
          if (/revert|invalid|not found|unsupported/i.test(err.message)) {
            // Multicall3 unusable here: send the calls individually instead.
            multicallBroken = true;
            others.push(...chunk);
          } else {
            chunk.forEach((p) => p.reject(err));
          }
        },
      };
      await sendBatch([agg]);
    }
  } else {
    others.push(...calls);
  }

  for (let i = 0; i < others.length; i += MAX_BATCH) {
    await sendBatch(others.slice(i, i + MAX_BATCH));
  }
}

function publicRpcCall<T>(method: string, params: unknown[] = []): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queue.push({ id: nextId++, method, params, resolve: resolve as (v: unknown) => void, reject });
    if (!flushTimer) flushTimer = setTimeout(flush, 15);
  });
}

/** Generic JSON-RPC call (public RPC with retries, wallet fallback). */
export const rpc = <T,>(method: string, params: unknown[] = []) => rpcCall<T>(method, params);

const toBig = (hex: string) => (!hex || hex === '0x' ? 0n : BigInt(hex));

export async function ethCall(to: string, data: string): Promise<bigint> {
  return toBig(await rpcCall<string>('eth_call', [{ to, data }, 'latest']));
}

export async function fetchBlockNumber(): Promise<number> {
  return parseInt(await rpcCall<string>('eth_blockNumber'), 16);
}

export async function fetchHypeBalance(address: string): Promise<bigint> {
  return toBig(await rpcCall<string>('eth_getBalance', [address, 'latest']));
}

export async function fetchReceiptStatus(hash: string): Promise<'pending' | 'success' | 'reverted'> {
  const receipt = await rpcCall<{ status?: string } | null>('eth_getTransactionReceipt', [hash]).catch(
    () => null
  );
  if (!receipt) return 'pending';
  return receipt.status === '0x1' ? 'success' : 'reverted';
}

export async function waitForReceipt(hash: string, timeoutMs = 120_000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const status = await fetchReceiptStatus(hash);
    if (status === 'success') return;
    if (status === 'reverted') throw new Error('Transaction reverted on-chain.');
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error('Still waiting for confirmation — check the explorer.');
}

export interface VaultState {
  usdcDecimals: number;
  totalAssets: bigint;
  totalSupply: bigint;
  depositsPaused: boolean;
}

export async function fetchVaultState(): Promise<VaultState> {
  const usdc = ELYSIUM_MAINNET.usdcAddress;
  const vault = ELYSIUM_MAINNET.solvContract;
  const [dec, assets, supply, paused] = await Promise.all([
    ethCall(usdc, SELECTORS.decimals),
    ethCall(usdc, encode.balanceOf(vault)),
    ethCall(vault, SELECTORS.totalSupply),
    ethCall(vault, SELECTORS.depositsPaused),
  ]);
  return {
    usdcDecimals: Number(dec),
    totalAssets: assets,
    totalSupply: supply,
    depositsPaused: paused !== 0n,
  };
}

export interface AccountState {
  hype: bigint;
  usdc: bigint;
  susd: bigint;
  usdcAllowance: bigint;
}

export async function fetchAccountState(holder: string): Promise<AccountState> {
  const usdc = ELYSIUM_MAINNET.usdcAddress;
  const vault = ELYSIUM_MAINNET.solvContract;
  const [hype, usdcBal, susd, allowance] = await Promise.all([
    fetchHypeBalance(holder),
    ethCall(usdc, encode.balanceOf(holder)),
    ethCall(vault, encode.balanceOf(holder)),
    ethCall(usdc, encode.allowance(holder, vault)),
  ]);
  return { hype, usdc: usdcBal, susd, usdcAllowance: allowance };
}

// ------------------------------------------------------------ Staking

// Must match SolvStaking.sol (fixed APR, fully pre-funded).
export const STAKE_TIERS = [
  { tier: 0, days: 30, aprBps: 560, label: '30 days' },
  { tier: 1, days: 90, aprBps: 1260, label: '90 days' },
  { tier: 2, days: 180, aprBps: 1930, label: '180 days' },
  { tier: 3, days: 360, aprBps: 2620, label: '360 days' },
] as const;

export const formatApr = (aprBps: number) => `${Number((aprBps / 100).toFixed(2))}%`;

/** Same formula as SolvStaking.quoteReward: amount × APR × lock / 365 days. */
export function quoteReward(amount: bigint, tier: number): bigint {
  const t = STAKE_TIERS[tier];
  return (amount * BigInt(t.aprBps) * BigInt(t.days * 86_400)) / (10_000n * 31_536_000n);
}

export interface StakePosition {
  id: number;
  amount: bigint;
  reward: bigint;
  claimed: bigint;
  startAt: number;
  unlockAt: number;
  tier: number;
  withdrawn: boolean;
}

export interface StakingState {
  totalStaked: bigint;
  totalRewardDebt: bigint;
  availableRewards: bigint;
  stakingPaused: boolean;
  earned: bigint;
  susdAllowance: bigint;
  positions: StakePosition[];
}

async function rawCall(to: string, data: string): Promise<string> {
  const res = await rpcCall<string>('eth_call', [{ to, data }, 'latest']);
  return res && res !== '0x' ? res.slice(2) : '';
}

export async function fetchStakingState(holder: string | null): Promise<StakingState> {
  const st = ELYSIUM_MAINNET.stakingContract;
  // aprBps(3) must be 2620 on the current contract (360-day tier); older
  // staking contracts don't have it.
  const aprTop = await ethCall(st, '0x05146f56' + uintWord(3n)).catch(() => 0n);
  if (aprTop !== 2620n) {
    throw new Error(
      'The staking contract address in VITE_SOLV_STAKING_CONTRACT is the old version. Deploy the fixed-APR staking contract and update the address.'
    );
  }
  const [totalStaked, totalRewardDebt, availableRewards, paused] = await Promise.all([
    ethCall(st, SELECTORS.totalStaked),
    ethCall(st, SELECTORS.totalRewardDebt),
    ethCall(st, SELECTORS.availableRewards),
    ethCall(st, SELECTORS.stakingPaused),
  ]);
  let earned = 0n;
  let susdAllowance = 0n;
  const positions: StakePosition[] = [];
  if (holder) {
    const [e, allowance, count] = await Promise.all([
      ethCall(st, SELECTORS.earned + addrWord(holder)),
      ethCall(ELYSIUM_MAINNET.solvContract, encode.allowance(holder, st)),
      ethCall(st, SELECTORS.positionCount + addrWord(holder)),
    ]);
    earned = e;
    susdAllowance = allowance;
    const n = Math.min(Number(count), 200);
    const rows = await Promise.all(
      Array.from({ length: n }, (_, i) =>
        rawCall(st, SELECTORS.positionOf + addrWord(holder) + uintWord(BigInt(i)))
      )
    );
    rows.forEach((hex, i) => {
      const w = (k: number) => BigInt('0x' + (hex.slice(64 * k, 64 * (k + 1)) || '0'));
      positions.push({
        id: i,
        amount: w(0),
        reward: w(1),
        claimed: w(2),
        startAt: Number(w(3)),
        unlockAt: Number(w(4)),
        tier: Number(w(5)),
        withdrawn: w(6) !== 0n,
      });
    });
  }
  return {
    totalStaked,
    totalRewardDebt,
    availableRewards,
    stakingPaused: paused !== 0n,
    earned,
    susdAllowance,
    positions,
  };
}

// ------------------------------------------------------------ Owner / misc

export async function fetchOwner(contract: string): Promise<string | null> {
  if (!isValidEvmAddress(contract)) return null;
  const v = await ethCall(contract, SELECTORS.owner);
  return '0x' + v.toString(16).padStart(40, '0');
}

/** Ask the wallet to show sUSD in its token list (EIP-747). */
export async function addSusdToWallet(provider: Eip1193Provider, decimals: number): Promise<boolean> {
  const ok = await provider.request({
    method: 'wallet_watchAsset',
    params: {
      type: 'ERC20',
      options: { address: ELYSIUM_MAINNET.solvContract, symbol: 'sUSD', decimals },
    } as unknown as unknown[],
  });
  return ok !== false;
}
