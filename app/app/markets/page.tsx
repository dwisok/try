'use client';

import { useState } from 'react';
import { runTx, useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';
import { errorMessage } from '@/lib/i18nApp';
import NumberFlow from '@/components/app/NumberFlow';
import Sparkline from '@/components/app/Sparkline';
import AmountModal from '@/components/app/AmountModal';
import type { MarketInfo } from '@/lib/protocol/types';

function fmtCap(usd: number): string {
  return usd >= 1_000_000 ? `$${(usd / 1_000_000).toFixed(0)}M` : `$${(usd / 1_000).toFixed(0)}K`;
}

export default function Markets() {
  const { ta } = useAppLang();
  const markets = useAppStore((s) => s.markets);
  const walletBalances = useAppStore((s) => s.walletBalances);
  const protocol = useAppStore((s) => s.protocol);
  const [selected, setSelected] = useState<MarketInfo | null>(null);
  const [depositing, setDepositing] = useState(false);
  const [busy, setBusy] = useState(false);

  if (markets.length === 0) {
    return (
      <div className="viewfade">
        <div className="sec-title">{ta.mktTitle}</div>
        <div className="skel" style={{ height: 380 }} />
      </div>
    );
  }

  const live = selected ? markets.find((m) => m.symbol === selected.symbol) ?? selected : null;
  const depositBalance = live ? walletBalances.rh[live.symbol] ?? 0 : 0;

  return (
    <div className="viewfade">
      <div className="sec-title">{ta.mktTitle}</div>
      <div className="table-scroll">
        <table className="dtable clickable">
          <thead>
            <tr>
              <th>{ta.colAsset}</th>
              <th>{ta.colRail}</th>
              <th>{ta.mktPrice}</th>
              <th>{ta.mkt24h}</th>
              <th>{ta.mktMaxLtv}</th>
              <th>{ta.mktSupplyCap}</th>
              <th>{ta.mktUtil}</th>
              <th>{ta.mktApr}</th>
            </tr>
          </thead>
          <tbody>
            {markets.map((m) => (
              <tr key={m.symbol} onClick={() => setSelected(m)}>
                <td>
                  <b>{m.symbol}</b>{' '}
                  <span style={{ color: 'var(--dimmer)', fontSize: 10 }}>{m.name}</span>
                </td>
                <td>
                  <span className={`rail-badge ${m.rail === 'SOL' ? 'sol' : 'rh'}`}>
                    {m.rail === 'SOL' ? ta.railSol : ta.railRh}
                  </span>
                </td>
                <td>
                  <NumberFlow value={m.priceUsd} decimals={2} prefix="$" />
                </td>
                <td className={m.change24h >= 0 ? 'rhc' : 'bad'}>
                  {m.change24h >= 0 ? '+' : ''}
                  {(m.change24h * 100).toFixed(2)}%
                </td>
                <td className="nvc">{(m.maxLtvNow * 100).toFixed(1)}%</td>
                <td>{fmtCap(m.supplyCapUsd)}</td>
                <td>
                  <div className="ubar">
                    <i style={{ width: `${m.utilization * 100}%` }} />
                  </div>
                </td>
                <td>{(m.borrowApr * 100).toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {live && (
        <>
          <div className="overlay" onClick={() => setSelected(null)} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={live.symbol}>
            <div className="dr-head">
              <h3>
                {live.symbol}{' '}
                <span style={{ color: 'var(--dimmer)', fontSize: 11, fontFamily: 'var(--mono)' }}>
                  {live.name}
                </span>
              </h3>
              <button className="x" onClick={() => setSelected(null)} aria-label="Close">
                ✕
              </button>
            </div>

            <div className="kvrow">
              <span>{ta.mktPrice}</span>
              <b>
                <NumberFlow value={live.priceUsd} decimals={2} prefix="$" />
              </b>
            </div>
            <div className="kvrow">
              <span>{ta.mkt24h}</span>
              <b className={live.change24h >= 0 ? 'rhc' : 'bad'}>
                {live.change24h >= 0 ? '+' : ''}
                {(live.change24h * 100).toFixed(2)}%
              </b>
            </div>
            <div className="kvrow">
              <span>{ta.mktMaxLtv}</span>
              <b className="nvc">{(live.maxLtvNow * 100).toFixed(1)}%</b>
            </div>
            <div className="kvrow">
              <span>{ta.mktApr}</span>
              <b>{(live.borrowApr * 100).toFixed(2)}%</b>
            </div>

            <div className="spark-wrap">
              <Sparkline data={live.sparkline} />
              <div style={{ fontSize: 9, letterSpacing: '.2em', color: 'var(--dimmer)', marginTop: 6 }}>
                {ta.mktDrawerTicks}
              </div>
            </div>

            <div className="sec-title">{ta.mktDrawerHaircut}</div>
            <p style={{ fontSize: 11, color: 'var(--dim)', lineHeight: 1.7 }}>
              {ta.mktDrawerHaircutBody.replace('{pct}', String(live.haircut * 100))}
            </p>

            <button
              className="abtn"
              style={{ width: '100%', marginTop: 18 }}
              onClick={() => setDepositing(true)}
            >
              {ta.mktDrawerDeposit}
            </button>
          </aside>

          {depositing && (
            <AmountModal
              title={`${ta.mktDrawerDeposit.replace(' →', '')} · ${live.symbol}`}
              balanceLabel={ta.brBalance}
              balance={depositBalance}
              unit={live.symbol}
              confirmLabel={ta.mktDrawerDeposit}
              busy={busy}
              onClose={() => setDepositing(false)}
              onConfirm={(amount) => {
                const symbol = live.symbol;
                setBusy(true);
                void runTx(
                  {
                    pending: ta.txPending,
                    success: `${symbol} · ${ta.txConfirmed}`,
                    error: (code) => `${ta.txFailed} — ${errorMessage(ta, code)}`,
                  },
                  () => protocol.deposit(symbol, amount),
                ).then(() => {
                  setBusy(false);
                  setDepositing(false);
                });
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
