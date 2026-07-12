import type { Metadata } from 'next';
import '@rainbow-me/rainbowkit/styles.css';
import '@solana/wallet-adapter-react-ui/styles.css';
import './app.css';
import Providers from './providers';
import AppShell from '@/components/app/AppShell';

export const metadata: Metadata = {
  title: 'KUDAN 九段 — App',
  description: 'Deposit tokenized stocks. Borrow USDG on Robinhood Chain, 24/7.',
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <AppShell>{children}</AppShell>
    </Providers>
  );
}
