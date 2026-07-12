'use client';

import Link from 'next/link';
import { useState } from 'react';
import { runTx, useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';
import { errorMessage } from '@/lib/i18nApp';
import NumberFlow from '@/components/app/NumberFlow';
import RingGauge from '@/components/app/RingGauge';
import BorrowPanel from '@/components/app/BorrowPanel';
import AmountModal from '@/components/app/AmountModal';
import type { AssetSymbol } from '@/lib/protocol/riskEngine';

const EXPLORER = 'https://explorer.robinhood.example/tx/';

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export default function Dashboard() {
  const { ta } = useAppLang();
  const position = useAppStore((s) => s.position);
  const activity = useAppStore((s) => s.activity);
  const protocol = useAppStore((s) => s.protocol);
  const [borrowOpen, setBorrowOpen] = useState(false);
  const [withdrawAsset, setWithdrawAsset] = useState<AssetSymbol | null>(null);
  const [busy, setBusy] = useState(false);

  if (!position) {
    return (
      <div className="viewfade">
        <div className="cards-row">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skel" style={{ height: 92 }} />
          ))}
        </div>
        <div className="skel" style={{ height: 300 }} />
      </div>
    );
  }

  const empty = position.collateralUsd <= 0 && position.debtUsd <= 0;
  const hfClamped = Math.min(position.hf, 3);
  const barPct = Math.min(100, Math.max(2, ((hfClamped - 0.8) / (3 - 0.8)) * 100));
  const withdrawUnits =
    withdrawAsset !== null
      ? position.collaterals.find((c) => c.asset === withdrawAsset)?.units ?? 0
      : 0;

  return (
    <div className="viewfade">
      <div className="cards-row">
        <div className="acard">
          <div className="k">{ta.dashCollateral}</div>
          <div className="v nvc">
            <NumberFlow value={position.collateralUsd} decimals={0} prefix="$" />
          </div>
        </div>
        <div className="acard">
          <div className="k">{ta.dashDebt}</div>
          <div className="v rhc">
            <NumberFlow value={position.debtUsd} decimals={2} prefix="$" />
          </div>
        </div>
        <div className="acard">
          <div className="k">{ta.dashNetApr}</div>
          <div className="v">
            <NumberFlow value={position.netApr * 100} decimals={2} suffix="%" />
          </div>
        </div>
        <div className="acard">
          <div className="k">{ta.dashMaxLtv}</div>
          <div className="v">
            <NumberFlow value={position.effLtv * 100} decimals={1} suffix="%" />
          </div>
        </div>
      </div>

      {empty ? (
        <div className="empty">
          <div className="jp">九</div>
          <h3>{ta.dashEmptyTitle}</h3>
          <p>{ta.dashEmptyBody}</p>
          <Link href="/app/bridge" className="abtn" style={{ textDecoration: 'none' }}>
            {ta.dashEmptyCta}
          </Link>
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(220px, 300px) 1fr',
              gap: 26,
              alignItems: 'center',
            }}
          >
            <RingGauge
              hf={position.hf}
              rank={position.debtUsd > 0 ? position.rank : 9}
              danger={position.liquidatable}
              label={position.debtUsd > 0 ? position.rankName : ta.dashNoDebt}
            />
            <div>
              <div className="sec-title">{ta.dashHealth}</div>
              <div className="hbar">
                <i style={{ width: `${barPct}%` }} />
                <span className="mark" style={{ left: `${((1 - 0.8) / (3 - 0.8)) * 100}%` }} />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 10,
                  color: 'var(--dimmer)',
                }}
              >
                <span>HF 0.8</span>
                <span style={{ color: 'var(--danger)' }}>1.00</span>
                <span>3.0+</span>
              </div>

              <div className="sec-title">{ta.dashLiqPrices}</div>
              {position.collaterals.map((c) => (
                <div className="kvrow" key={c.asset}>
                  <span>{c.asset}</span>
                  <b className={c.liquidationPriceUsd >= c.priceUsd * 0.9 ? 'bad' : ''}>
                    {position.debtUsd > 0 && c.liquidationPriceUsd > 0
                      ? `$${c.liquidationPriceUsd.toFixed(2)}`
                      : '—'}
                  </b>
                </div>
              ))}

              <button className="abtn" style={{ marginTop: 18 }} onClick={() => setBorrowOpen(true)}>
                {ta.borrowCta}
              </button>
            </div>
          </div>

          <div className="sec-title">{ta.dashPositions}</div>
          <div className="table-scroll">
            <table className="dtable">
              <thead>
                <tr>
                  <th>{ta.colAsset}</th>
                  <th>{ta.colRail}</th>
                  <th>{ta.colUnits}</th>
                  <th>{ta.colPrice}</th>
                  <th>{ta.colValue}</th>
                  <th>{ta.colLiqPrice}</th>
                  <th>{ta.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {position.collaterals.map((c) => (
                  <tr key={c.asset}>
                    <td>
                      <b>{c.asset}</b>
                    </td>
                    <td>
                      <span className={`rail-badge ${c.asset.startsWith('x') ? 'sol' : 'rh'}`}>
                        {c.asset.startsWith('x') ? ta.railSol : ta.railRh}
                      </span>
                    </td>
                    <td>{c.units.toLocaleString('en-US', { maximumFractionDigits: 4 })}</td>
                    <td>
                      <NumberFlow value={c.priceUsd} decimals={2} prefix="$" />
                    </td>
                    <td className="nvc">
                      <NumberFlow value={c.valueUsd} decimals={0} prefix="$" />
                    </td>
                    <td className={position.debtUsd > 0 ? 'bad' : ''}>
                      {position.debtUsd > 0 && c.liquidationPriceUsd > 0
                        ? `$${c.liquidationPriceUsd.toFixed(2)}`
                        : '—'}
                    </td>
                    <td>
                      <button className="abtn ghost sm" onClick={() => setWithdrawAsset(c.asset)}>
                        {ta.actionWithdraw}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="sec-title">{ta.dashActivity}</div>
      <div className="feed">
        {activity.length === 0 && (
          <span style={{ fontSize: 11, color: 'var(--dimmer)', padding: '8px 2px' }}>—</span>
        )}
        {activity.map((a) => (
          <div className="fitem" key={a.id}>
            <span className={`tag${a.kind === 'liquidation' ? ' bad' : ''}`}>
              {a.kind.toUpperCase()}
            </span>
            <span>{a.summary}</span>
            <span className="hash">
              <a href={`${EXPLORER}${a.hash}`} target="_blank" rel="noreferrer">
                {a.hash.slice(0, 10)}…
              </a>
            </span>
            <time>{timeAgo(a.timestamp)}</time>
          </div>
        ))}
      </div>

      {borrowOpen && <BorrowPanel onClose={() => setBorrowOpen(false)} />}
      {withdrawAsset !== null && (
        <AmountModal
          title={`${ta.actionWithdraw} · ${withdrawAsset}`}
          balanceLabel={ta.colUnits}
          balance={withdrawUnits}
          unit={withdrawAsset}
          confirmLabel={ta.actionWithdraw}
          busy={busy}
          onClose={() => setWithdrawAsset(null)}
          onConfirm={(amount) => {
            const asset = withdrawAsset;
            setBusy(true);
            void runTx(
              {
                pending: ta.txPending,
                success: `${ta.actionWithdraw} ${asset} · ${ta.txConfirmed}`,
                error: (code) => `${ta.txFailed} — ${errorMessage(ta, code)}`,
              },
              () => protocol.withdraw(asset, amount),
            ).then(() => {
              setBusy(false);
              setWithdrawAsset(null);
            });
          }}
        />
      )}
    </div>
  );
}
