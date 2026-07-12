import type { Metadata } from 'next';
import { Archivo, JetBrains_Mono, Shippori_Mincho } from 'next/font/google';
import './globals.css';

const disp = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-disp',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const jp = Shippori_Mincho({
  subsets: ['latin'],
  weight: ['500', '700', '800'],
  variable: '--font-jp',
  display: 'swap',
});

const TITLE = 'KUDAN 九段 — Ninth-dan lending on Robinhood Chain';
const DESCRIPTION =
  'Deposit NVDA Stock Tokens. Borrow USDG. Your silicon keeps working while you stay liquid. Built on Robinhood Chain.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    siteName: 'KUDAN',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary',
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${disp.variable} ${mono.variable} ${jp.variable}`}>
      <body>{children}</body>
    </html>
  );
}
