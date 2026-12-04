// On-chain activity (event logs) for sUSD and SolvStaking.
import { ELYSIUM_MAINNET, isStakingDeployed, rpc } from './elysiumRpc';

export const TOPICS = {
  Transfer: '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
  Deposited: '0x8752a472e571a816aea92eec8dae9baf628e840f4929fbcc2d155e6233ff68a7',
  Redeemed: '0x27d4634c833b7622a0acddbf7f746183625f105945e95c723ad1d5a9f2a0b6fc',
  Staked: '0xec37e074d2760ee9315a4546980478b4963706b90e6185818e9bf2b4e0d8db9a',
  RewardClaimed: '0xf01da32686223933d8a18a391060918c7f11a3648639edd87ae013e2e2731743',
  Withdrawn: '0x92ccf450a286a957af52509bc1c9939d1a6a481783e142e41e2499f0bb66ebc6',
} as const;

export type ActivityKind = 'deposit' | 'redeem' | 'send' | 'receive' | 'stake' | 'claim' | 'withdraw';

export interface Activity {
  kind: ActivityKind;
  account: string; // the user the event is about
  amount: bigint; // sUSD or USDC units (same decimals)
  hash: string;
  block: number;
  logIndex: number;
  counterparty?: string; // for send / receive
  tier?: number; // for stake
  reward?: bigint; // for stake
  timestamp?: number; // unix seconds
}

interface RawLog {
  address: string;
  topics: string[];
  data: string;
  blockNumber: string;
  transactionHash: string;
  logIndex: string;
}

const ZERO = '0x0000000000000000000000000000000000000000';
const topicAddr = (addr: string) => '0x' + addr.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const addrFromTopic = (t: string) => '0x' + t.slice(-40);
const word = (data: string, i: number) => BigInt('0x' + (data.replace(/^0x/, '').slice(64 * i, 64 * (i + 1)) || '0'));

// ------------------------------------------------------------ log fetching

const RANGE_ERR = /range|limit|too many|exceed|10000|max|block|timeout|response size/i;

async function latestBlock(): Promise<number> {
  return parseInt(await rpc<string>('eth_blockNumber'), 16);
}

async function getLogsAdaptive(
  filter: { address: string; topics: (string | string[] | null)[] },
  from: number,
  to: number,
  depth = 0
): Promise<RawLog[]> {
  try {
    return await rpc<RawLog[]>('eth_getLogs', [
      { ...filter, fromBlock: '0x' + from.toString(16), toBlock: '0x' + to.toString(16) },
    ]);
  } catch (err) {
    const msg = (err as Error)?.message || '';
    if (depth >= 14 || to - from < 2_000 || !RANGE_ERR.test(msg)) throw err;
    const mid = Math.floor((from + to) / 2);
    const left = await getLogsAdaptive(filter, from, mid, depth + 1);
    const right = await getLogsAdaptive(filter, mid + 1, to, depth + 1);
    return left.concat(right);
  }
}

const deployBlockMemo = new Map<string, Promise<number>>();

/** First block where `address` has code (binary search), cached per browser. */
function deployBlock(address: string, envValue: string | undefined, latest: number): Promise<number> {
  const k = address.toLowerCase();
  if (!deployBlockMemo.has(k)) {
    const p = findDeployBlock(address, envValue, latest);
    p.catch(() => deployBlockMemo.delete(k));
    deployBlockMemo.set(k, p);
  }
  return deployBlockMemo.get(k)!;
}

async function findDeployBlock(address: string, envValue: string | undefined, latest: number): Promise<number> {
  const fromEnv = parseInt(envValue || '', 10);
  if (fromEnv > 0) return fromEnv;
  const key = `solv:deploy:${address.toLowerCase()}`;
  try {
    const cached = parseInt(localStorage.getItem(key) || '', 10);
    if (cached > 0) return cached;
  } catch {
    /* storage unavailable */
  }
  let lo = 0;
  let hi = latest;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const code = await rpc<string>('eth_getCode', [address, '0x' + mid.toString(16)]).catch(() => '0x');
    if (code && code !== '0x') hi = mid;
    else lo = mid + 1;
  }
  try {
    localStorage.setItem(key, String(lo));
  } catch {
    /* ignore */
  }
  return lo;
}

async function logsSinceDeploy(
  address: string,
  envDeploy: string | undefined,
  topics: (string | string[] | null)[]
): Promise<RawLog[]> {
  const latest = await latestBlock();
  // Try the whole history first; many RPCs allow it for narrow topic filters.
  try {
    return await rpc<RawLog[]>('eth_getLogs', [{ address, topics, fromBlock: '0x0', toBlock: 'latest' }]);
  } catch (err) {
    if (!RANGE_ERR.test((err as Error)?.message || '')) throw err;
  }
  const from = await deployBlock(address, envDeploy, latest);
  return getLogsAdaptive({ address, topics }, from, latest);
}

async function addTimestamps(items: Activity[]): Promise<Activity[]> {
  const blocks = [...new Set(items.map((i) => i.block))];
  const results = await Promise.all(
    blocks.map((b) =>
      rpc<{ timestamp: string } | null>('eth_getBlockByNumber', ['0x' + b.toString(16), false]).catch(() => null)
    )
  );
  const ts = new Map(blocks.map((b, i) => [b, results[i] ? parseInt(results[i]!.timestamp, 16) : undefined]));
  return items.map((i) => ({ ...i, timestamp: ts.get(i.block) }));
}

const sortDesc = (a: Activity, b: Activity) => b.block - a.block || b.logIndex - a.logIndex;
const base = (l: RawLog) => ({
  hash: l.transactionHash,
  block: parseInt(l.blockNumber, 16),
  logIndex: parseInt(l.logIndex, 16),
});

const env = import.meta.env as Record<string, string | undefined>;

// ------------------------------------------------------------ public API

/** Deposits, redemptions, sends and receives for one wallet. */
export async function fetchVaultActivity(account: string, limit = 25): Promise<Activity[]> {
  const vault = ELYSIUM_MAINNET.solvContract;
  const staking = (ELYSIUM_MAINNET.stakingContract || '').toLowerCase();
  const me = topicAddr(account);
  const dep = env.VITE_SOLV_DEPLOY_BLOCK;
  const [deposits, redeems, outgoing, incoming] = await Promise.all([
    logsSinceDeploy(vault, dep, [TOPICS.Deposited, me]),
    logsSinceDeploy(vault, dep, [TOPICS.Redeemed, me]),
    logsSinceDeploy(vault, dep, [TOPICS.Transfer, me]),
    logsSinceDeploy(vault, dep, [TOPICS.Transfer, null, me]),
  ]);
  const items: Activity[] = [
    ...deposits.map((l) => ({ kind: 'deposit' as const, account, amount: word(l.data, 0), ...base(l) })),
    ...redeems.map((l) => ({ kind: 'redeem' as const, account, amount: word(l.data, 0), ...base(l) })),
    ...outgoing
      .filter((l) => {
        const to = addrFromTopic(l.topics[2]);
        return to !== ZERO && to !== staking;
      })
      .map((l) => ({
        kind: 'send' as const,
        account,
        amount: word(l.data, 0),
        counterparty: addrFromTopic(l.topics[2]),
        ...base(l),
      })),
    ...incoming
      .filter((l) => {
        const from = addrFromTopic(l.topics[1]);
        return from !== ZERO && from !== staking;
      })
      .map((l) => ({
        kind: 'receive' as const,
        account,
        amount: word(l.data, 0),
        counterparty: addrFromTopic(l.topics[1]),
        ...base(l),
      })),
  ]
    .sort(sortDesc)
    .slice(0, limit);
  return addTimestamps(items);
}

function decodeStakingLog(l: RawLog): Activity | null {
  const account = addrFromTopic(l.topics[1] || '');
  switch (l.topics[0]) {
    case TOPICS.Staked:
      return {
        kind: 'stake',
        account,
        amount: word(l.data, 0),
        tier: Number(word(l.data, 1)),
        reward: word(l.data, 2),
        ...base(l),
      };
    case TOPICS.RewardClaimed:
      return { kind: 'claim', account, amount: word(l.data, 0), ...base(l) };
    case TOPICS.Withdrawn:
      return { kind: 'withdraw', account, amount: word(l.data, 0), ...base(l) };
    default:
      return null;
  }
}

/** Stakes, reward claims and withdrawals for one wallet. */
export async function fetchStakingActivity(account: string, limit = 25): Promise<Activity[]> {
  if (!isStakingDeployed()) return [];
  const logs = await logsSinceDeploy(ELYSIUM_MAINNET.stakingContract, env.VITE_STAKING_DEPLOY_BLOCK, [
    [TOPICS.Staked, TOPICS.RewardClaimed, TOPICS.Withdrawn],
    topicAddr(account),
  ]);
  const items = logs
    .map(decodeStakingLog)
    .filter((x): x is Activity => !!x)
    .sort(sortDesc)
    .slice(0, limit);
  return addTimestamps(items);
}

export interface GlobalActivity {
  stakers: number; // wallets that have ever staked
  activeStakes: number; // stakes not yet withdrawn
  recent: Activity[];
}

/** Protocol-wide numbers and the latest events from everyone. */
export async function fetchGlobalActivity(limit = 12): Promise<GlobalActivity> {
  const vault = ELYSIUM_MAINNET.solvContract;
  const [vaultLogs, stakingLogs] = await Promise.all([
    logsSinceDeploy(vault, env.VITE_SOLV_DEPLOY_BLOCK, [[TOPICS.Deposited, TOPICS.Redeemed]]),
    isStakingDeployed()
      ? logsSinceDeploy(ELYSIUM_MAINNET.stakingContract, env.VITE_STAKING_DEPLOY_BLOCK, [
          [TOPICS.Staked, TOPICS.RewardClaimed, TOPICS.Withdrawn],
        ])
      : Promise.resolve([] as RawLog[]),
  ]);
  const vaultItems: Activity[] = vaultLogs.map((l) => ({
    kind: l.topics[0] === TOPICS.Deposited ? 'deposit' : 'redeem',
    account: addrFromTopic(l.topics[1]),
    amount: word(l.data, 0),
    ...base(l),
  }));
  const stakingItems = stakingLogs.map(decodeStakingLog).filter((x): x is Activity => !!x);
  const stakes = stakingItems.filter((i) => i.kind === 'stake');
  const withdrawals = stakingItems.filter((i) => i.kind === 'withdraw').length;
  const recent = [...vaultItems, ...stakingItems.filter((i) => i.kind !== 'claim')].sort(sortDesc).slice(0, limit);
  return {
    stakers: new Set(stakes.map((s) => s.account.toLowerCase())).size,
    activeStakes: Math.max(0, stakes.length - withdrawals),
    recent: await addTimestamps(recent),
  };
}
