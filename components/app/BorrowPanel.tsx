'use client';

import { useMemo, useState } from 'react';
import { runTx, useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';
import { errorMessage } from '@/lib/i18nApp';
import {
  borrowRate,
  DAN_NAMES,
  hfToRank,
  liquidationPrice,
  liquidationThreshold,
  effectiveLtv,
} from '@/lib/protocol/riskEngine';

export default function BorrowPanel({ onClose }: { onClose: () => void }) {
  const { ta } = useAppLang();
  const position = useAppStore((s) => s.position);
  const markets = useAppStore((s) => s.markets);
  const regime = useAppStore((s) => s.regime);
  const stakeInfo = useAppStore((s) => s.stakeInfo);
  const protocol = useAppStore((s) => s.protocol);
  const setPayInKudan = useAppStore((s) => s.setPayInKudan);

  const [tab, setTab] = useState<'borrow' | 'repay'>('borrow');
  const [raw, setRaw] = useState('');
  const [riskOk, setRiskOk] = useState(false);
  const [busy, setBusy] = useState(false);

  const amount = Number(raw) || 0;

  const preview = useMemo(() => {
    if (!position || !regime || !stakeInfo) return null;
    const delta = tab === 'borrow' ? amount : -Math.min(amount, position.debtUsd);
    const newDebt = Math.max(0, position.debtUsd + delta);
    // Weighted liq threshold × collateral is invariant in debt.
    const weightedLiq = position.collateralUsd * position.liqTh;
    const newHf = newDebt > 0 ? weightedLiq / newDebt : Infinity;
    const newRank = newDebt > 0 ? hfToRank(newHf) : 9;
    const oldRank = position.debtUsd > 0 ? position.rank : 9;
    // Liq price on the largest collateral leg.
    const top = [...position.collaterals].sort((a, b) => b.valueUsd - a.valueUsd)[0];
    let newLiqPx = 0;
    if (top && newDebt > 0 && position.collateralUsd > 0) {
      const th = liquidationThreshold(
        effectiveLtv(regime.regime, top.asset, stakeInfo.tier),
      );
      newLiqPx = liquidationPrice(
        top.units,
        newDebt * (top.valueUsd / position.collateralUsd),
        th,
      );
    }
    const avgUtil =
      markets.length > 0
        ? markets.reduce((a, m) => a + m.utilization, 0) / markets.length
        : 0;
    const rate = borrowRate({
      utilization: avgUtil,
      payInKudan: position.payInKudan,
      tier: stakeInfo.tier,
    });
    return { newDebt, newHf, newRank, oldRank, newLiqPx, rate, topAsset: top?.asset };
  }, [position, regime, stakeInfo, markets, amount, tab]);

  if (!position || !preview) return null;

  const maxBorrow = Math.max(0, position.maxBorrowUsd - position.debtUsd);
  const maxAmount = tab === 'borrow' ? maxBorrow : position.debtUsd;
  const valid = amount > 0 && amount <= maxAmount + 1e-9;
  const highRisk = tab === 'borrow' && preview.newRank < 2;
  const canSubmit = valid && !busy && (!highRisk || riskOk);
  const rankDir =
    preview.newRank > preview.oldRank ? 'up' : preview.newRank < preview.oldRank ? 'down' : 'same';

  const submit = async () => {
    setBusy(true);
    await runTx(
      {
        pending: ta.txPending,
        success: `${tab === 'borrow' ? ta.boBorrow : ta.boRepay} · ${ta.txConfirmed}`,
        error: (code) => `${ta.txFailed} — ${errorMessage(ta, code)}`,
      },
      () => (tab === 'borrow' ? protocol.borrow(amount) : protocol.repay(amount)),
    );
    setBusy(false);
    setRaw('');
  };

  const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={ta.boTitle}>
        <div className="dr-head">
          <h3>{ta.boTitle}</h3>
          <button className="x" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {position.collateralUsd <= 0 ? (
          <p style={{ fontSize: 12, color: 'var(--dim)' }}>{ta.boNoCollateral}</p>
        ) : (
          <>
            <div className="aseg">
              <button className={tab === 'borrow' ? 'act' : ''} onClick={() => setTab('borrow')}>
                {ta.boBorrow}
              </button>
              <button className={tab === 'repay' ? 'act' : ''} onClick={() => setTab('repay')}>
                {ta.boRepay}
              </button>
            </div>

            <div className="afield">
              <label>
                <span>{ta.boAmount}</span>
                <span>
                  {ta.boMax}{' '}
                  {maxAmount.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </span>
              </label>
              <div className="inrow">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={raw}
                  placeholder="0.00"
                  onChange={(e) => setRaw(e.target.value)}
                />
                <button className="maxb" onClick={() => setRaw(maxAmount.toFixed(2))}>
                  {ta.boMax}
                </button>
              </div>
            </div>

            <div className="kvrow">
              <span>{ta.boNewHf}</span>
              <b className={preview.newHf < 1.25 ? 'bad' : preview.newHf < 1.75 ? '' : 'rhc'}>
                {preview.newHf === Infinity || preview.newHf > 9 ? '9+' : preview.newHf.toFixed(2)}
              </b>
            </div>
            <div className="kvrow">
              <span>{ta.boNewRank}</span>
              <span className="rankmove">
                <span className="from">
                  D{Math.max(1, preview.oldRank)} {DAN_NAMES[Math.max(1, preview.oldRank) - 1]}
                </span>
                <span>→</span>
                <b className={`to ${rankDir}`}>
                  {preview.newRank === 0
                    ? 'SEISAN'
                    : `D${preview.newRank} ${DAN_NAMES[preview.newRank - 1]}`}
                </b>
              </span>
            </div>
            <div className="kvrow">
              <span>
                {ta.boNewLiq}
                {preview.topAsset ? ` · ${preview.topAsset}` : ''}
              </span>
              <b>{preview.newLiqPx > 0 ? `$${preview.newLiqPx.toFixed(2)}` : '—'}</b>
            </div>

            <div className="sec-title">{ta.boAprBreakdown}</div>
            <div className="kvrow">
              <span>{ta.boBase}</span>
              <b>{pct(preview.rate.baseApr)}</b>
            </div>
            <div className="kvrow">
              <span>{ta.boUtil}</span>
              <b>+{pct(preview.rate.utilizationApr)}</b>
            </div>
            <div className="kvrow">
              <span>{ta.boKudanCut}</span>
              <b className={position.payInKudan ? 'rhc' : ''}>
                {position.payInKudan
                  ? `−${pct(preview.rate.scheduleApr * (1 - preview.rate.kudanMultiplier))}`
                  : '—'}
              </b>
            </div>
            <div className="kvrow">
              <span>{ta.boTierCut}</span>
              <b className={preview.rate.tierDiscount > 0 ? 'rhc' : ''}>
                {preview.rate.tierDiscount > 0 ? `−${pct(preview.rate.tierDiscount)}` : '—'}
              </b>
            </div>
            <div className="kvrow">
              <span>{ta.boTotal}</span>
              <b className="nvc">{pct(preview.rate.apr)}</b>
            </div>

            <div style={{ margin: '16px 0' }}>
              <label className={`atoggle${position.payInKudan ? ' on' : ''}`}>
                <span className="tk" />
                {ta.boPayInKudan}
                <input
                  type="checkbox"
                  checked={position.payInKudan}
                  onChange={(e) => void setPayInKudan(e.target.checked)}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {highRisk && (
              <label
                className="atoggle"
                style={{ color: 'var(--danger)', margin: '4px 0 16px', alignItems: 'flex-start' }}
              >
                <input
                  type="checkbox"
                  checked={riskOk}
                  onChange={(e) => setRiskOk(e.target.checked)}
                  style={{ accentColor: 'var(--danger)', marginTop: 2 }}
                />
                <span style={{ fontSize: 10, lineHeight: 1.6 }}>{ta.boRiskCheck}</span>
              </label>
            )}

            <button
              className={`abtn${highRisk ? ' danger' : ''}`}
              style={{ width: '100%' }}
              disabled={!canSubmit}
              onClick={() => void submit()}
            >
              {highRisk ? ta.boConfirmRisk : ta.boConfirm}
            </button>
          </>
        )}
      </aside>
    </>
  );
}
