'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import { LiveProtocol } from '@/lib/protocol/live';
import { useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';
import { readLiveEnv } from '@/lib/protocol/env';
import ModeSwitcher from './ModeSwitcher';
import RegimePill from './RegimePill';
import WalletButtons from './WalletButtons';
import Toasts from './Toasts';
import DevPanel from './DevPanel';

const LINKS = [
  { href: '/app', key: 'navDashboard', n: '01' },
  { href: '/app/markets', key: 'navMarkets', n: '02' },
  { href: '/app/bridge', key: 'navBridge', n: '03' },
  { href: '/app/stake', key: 'navStake', n: '04' },
] as const;

function truncate(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { lang, ta, toggle } = useAppLang();
  const pathname = usePathname();
  const mode = useAppStore((s) => s.mode);
  const hydrate = useAppStore((s) => s.hydrate);
  const tick = useAppStore((s) => s.tick);
  const protocol = useAppStore((s) => s.protocol);
  const refresh = useAppStore((s) => s.refresh);
  const { address } = useAccount();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    hydrate();
    const id = setInterval(() => tick(), 2000);
    return () => clearInterval(id);
  }, [hydrate, tick]);

  // Wire the connected EVM account into LIVE mode reads/writes.
  useEffect(() => {
    if (protocol instanceof LiveProtocol) {
      protocol.setAccount(address ?? null);
      void refresh();
    }
  }, [protocol, address, refresh]);

  const env = readLiveEnv();

  return (
    <div className="app-root">
      <nav className="app-nav">
        <Link className="logo" href="/">
          <span className="seal">九</span>
          KUDAN <small>九段</small>
        </Link>
        <ModeSwitcher />
        <div className="spacer" />
        <RegimePill />
        <WalletButtons />
        <button
          className="langbtn"
          aria-label="Traduire la page / Translate page"
          onClick={toggle}
        >
          {lang === 'en' ? 'FR' : 'EN'}
        </button>
      </nav>

      {mounted && (
        <div className={`app-banner${mode === 'live' ? ' live' : ''}`}>
          {mode === 'live' ? (
            <>
              {ta.bannerLive} · <b>{env.vaultAddress ? truncate(env.vaultAddress) : '—'}</b>
            </>
          ) : (
            ta.bannerDemo
          )}
        </div>
      )}

      <div className="app-body">
        <aside className="app-side">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={pathname === l.href ? 'act' : ''}>
              <span>{l.n}</span>
              {ta[l.key]}
            </Link>
          ))}
        </aside>
        <main className="app-main">{children}</main>
      </div>

      <nav className="tabbar">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={pathname === l.href ? 'act' : ''}>
            {ta[l.key]}
          </Link>
        ))}
      </nav>

      <Toasts />
      {mounted && mode === 'demo' && <DevPanel />}
    </div>
  );
}
