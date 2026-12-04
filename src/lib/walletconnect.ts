// WalletConnect v2 (Reown) support, loaded on demand from jsDelivr so the
// main bundle stays small. Enabled only when VITE_WALLETCONNECT_PROJECT_ID is
// set (free project id from https://cloud.reown.com).
import { ELYSIUM_MAINNET, type Eip1193Provider } from './elysiumRpc';

export const WC_PROJECT_ID = ((import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined) || '').trim();
export const isWalletConnectEnabled = () => WC_PROJECT_ID.length > 0;

const PROVIDER_URL = 'https://cdn.jsdelivr.net/npm/@walletconnect/ethereum-provider@2/+esm';
const QR_URL = 'https://cdn.jsdelivr.net/npm/qrcode@1/+esm';

export interface WcProvider extends Eip1193Provider {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  accounts: string[];
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener: (event: string, listener: (...args: unknown[]) => void) => void;
}

let providerPromise: Promise<WcProvider> | null = null;

async function getProvider(): Promise<WcProvider> {
  if (!providerPromise) {
    providerPromise = (async () => {
      const mod = (await import(/* @vite-ignore */ PROVIDER_URL)) as {
        EthereumProvider?: { init: (opts: unknown) => Promise<WcProvider> };
        default?: { EthereumProvider?: { init: (opts: unknown) => Promise<WcProvider> } };
      };
      const EthereumProvider = mod.EthereumProvider ?? mod.default?.EthereumProvider;
      if (!EthereumProvider) throw new Error('WalletConnect failed to load.');
      return EthereumProvider.init({
        projectId: WC_PROJECT_ID,
        optionalChains: [ELYSIUM_MAINNET.chainIdDecimal],
        rpcMap: { [ELYSIUM_MAINNET.chainIdDecimal]: ELYSIUM_MAINNET.rpcUrl },
        showQrModal: false,
        metadata: {
          name: 'SOLVER',
          description: 'USDG-backed dollar on Robinhood Chain',
          url: window.location.origin,
          icons: [`${window.location.origin}/apple-touch-icon.png`],
        },
      });
    })().catch((err) => {
      providerPromise = null;
      throw err;
    });
  }
  return providerPromise;
}

export async function qrDataUrl(text: string): Promise<string> {
  const mod = (await import(/* @vite-ignore */ QR_URL)) as {
    toDataURL?: (t: string, o: unknown) => Promise<string>;
    default?: { toDataURL: (t: string, o: unknown) => Promise<string> };
  };
  const toDataURL = mod.toDataURL ?? mod.default?.toDataURL;
  if (!toDataURL) throw new Error('QR code failed to load.');
  return toDataURL(text, { margin: 1, width: 280, color: { dark: '#111111', light: '#ffffff' } });
}

/** Deep links that hand the WalletConnect URI to popular mobile wallets. */
export const mobileWalletLinks = (uri: string) => {
  const u = encodeURIComponent(uri);
  return [
    { name: 'MetaMask', href: `https://metamask.app.link/wc?uri=${u}` },
    { name: 'Trust', href: `https://link.trustwallet.com/wc?uri=${u}` },
    { name: 'Rainbow', href: `https://rnbwapp.com/wc?uri=${u}` },
    { name: 'Other wallet', href: uri },
  ];
};

/**
 * Start a WalletConnect session. `onUri` receives the pairing URI to show as a
 * QR code / deep links. Resolves with the connected provider and account.
 */
export async function connectWalletConnect(onUri: (uri: string) => void): Promise<{ provider: WcProvider; account: string }> {
  const provider = await getProvider();
  const handler = (uri: unknown) => onUri(String(uri));
  provider.on('display_uri', handler);
  try {
    await provider.connect();
  } finally {
    provider.removeListener('display_uri', handler);
  }
  const account = provider.accounts?.[0];
  if (!account) throw new Error('No account was approved in the wallet.');
  return { provider, account };
}
