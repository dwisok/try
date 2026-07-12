'use client';

import { useMemo, useState } from 'react';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { darkTheme, getDefaultConfig, RainbowKitProvider } from '@rainbow-me/rainbowkit';
import { defineChain } from 'viem';
import { clusterApiUrl } from '@solana/web3.js';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets';
import { LangProvider } from '@/lib/useLang';
import { readLiveEnv } from '@/lib/protocol/env';

export function robinhoodChain() {
  const env = readLiveEnv();
  return defineChain({
    id: env.chainId ?? 31337,
    name: 'Robinhood Chain',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: {
      default: { http: [env.rpcUrl ?? 'http://127.0.0.1:8545'] },
    },
  });
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  const wagmiConfig = useMemo(
    () =>
      getDefaultConfig({
        appName: 'KUDAN 九段',
        projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID ?? 'kudan-demo',
        chains: [robinhoodChain()],
        ssr: true,
      }),
    [],
  );

  // Phantom + Solflare registered explicitly; Backpack is auto-discovered
  // through the Wallet Standard.
  const solWallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    [],
  );

  return (
    <LangProvider>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <RainbowKitProvider
            theme={darkTheme({ accentColor: '#76b900', accentColorForeground: '#050807' })}
          >
            <ConnectionProvider endpoint={clusterApiUrl('mainnet-beta')}>
              <WalletProvider wallets={solWallets} autoConnect={false}>
                <WalletModalProvider>{children}</WalletModalProvider>
              </WalletProvider>
            </ConnectionProvider>
          </RainbowKitProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </LangProvider>
  );
}
