'use client';

import Reveal from '@/components/landing/Reveal';
import { ASSETS, LIQ_BONUS, RANK_NAMES, REGIMES, STAKE_TIERS } from '@/lib/simulator';
import { useLang } from '@/lib/useLang';
import { useSimulator } from '@/lib/useSimulator';

const ORDINALS: Record<number, string> = { 1: 'ST', 2: 'ND', 3: 'RD' };

export default function Simulator() {
  const { t } = useLang();
  const {
    assetIdx,
    dep,
    borPct,
    regimeIdx,
    stakeIdx,
    asset,
    result,
    setAssetIdx,
    setDep,
    setBorPct,
    setRegimeIdx,
    setStakeIdx,
  } = useSimulator();

  const { ltv, colUsd, borrowed, hf, liqPx, rank, danger } = result;

  const hfWidth = Math.min(100, Math.max(2, ((hf - 0.8) / (3 - 0.8)) * 100));
  const rankKj = danger ? 'LIQ' : borrowed > 0 ? `D${rank}` : 'D9';
  const rankName = danger
    ? 'SEISAN — LIQUIDATION ZONE'
    : borrowed > 0
      ? `${RANK_NAMES[rank - 1]} — ${rank}${ORDINALS[rank] ?? 'TH'} DAN`
      : 'KUDAN — NO DEBT';
  const rankDesc = danger
    ? `HF < 1.05 — keepers can seize collateral at a ${((LIQ_BONUS - 1) * 100).toFixed(0)}% bonus.`
    : borrowed > 0
      ? t.descs[rank - 1]
      : 'Deposit only. Untouchable.';

  return (
    <section id="demo">
      <div className="wrap">
        <Reveal className="eyebrow">
          <span className="kj">03</span> {t.demoEyebrow}
        </Reveal>
        <Reveal as="h2">
          {t.demoH2a}
          <span className="g">{t.demoH2b}</span>
        </Reveal>
        <Reveal as="p" className="sub">
          {t.demoSub}
        </Reveal>

        <Reveal className="sim">
          <div className="sim-panel">
            <div className="sim-h">
              <span>INPUTS</span>
              <span>I/O</span>
            </div>
            <div className="fld">
              <label>COLLATERAL · SOLANA xSTOCK</label>
              <div className="mode-row" role="group" aria-label="Collateral asset">
                {ASSETS.map((a, i) => (
                  <button
                    key={a.ticker}
                    className={`mode asset${i === assetIdx ? ' act' : ''}`}
                    onClick={() => setAssetIdx(i)}
                  >
                    {a.ticker}
                    <br />
                    {a.priceLabel}
                  </button>
                ))}
              </div>
            </div>
            <div className="fld">
              <label htmlFor="depR">
                {t.simDeposit} <span>{asset.ticker}</span> <output>{dep}</output>
              </label>
              <input
                type="range"
                id="depR"
                min={10}
                max={1000}
                step={10}
                value={dep}
                onChange={(e) => setDep(Number(e.target.value))}
                aria-label="Deposit amount"
              />
            </div>
            <div className="fld">
              <label htmlFor="borR">
                {t.simBorrow} <output>{borPct}%</output>
              </label>
              <input
                type="range"
                id="borR"
                className="rh-r"
                min={0}
                max={100}
                step={1}
                value={borPct}
                onChange={(e) => setBorPct(Number(e.target.value))}
                aria-label="Borrow percentage of maximum"
              />
            </div>
            <div className="fld">
              <label>{t.simRegime}</label>
              <div className="mode-row" role="group" aria-label="Market regime">
                {REGIMES.map((r, i) => (
                  <button
                    key={r.label}
                    className={`mode${r.warn ? ' warn' : ''}${i === regimeIdx ? ' act' : ''}`}
                    onClick={() => setRegimeIdx(i)}
                  >
                    {r.label}
                    <br />
                    {r.ltv}% LTV
                  </button>
                ))}
              </div>
            </div>
            <div className="fld">
              <label>$KUDAN STAKE · LTV BOOST</label>
              <div
                className="mode-row"
                role="group"
                aria-label="KUDAN staking tier"
                style={{ gridTemplateColumns: 'repeat(3,1fr)' }}
              >
                {STAKE_TIERS.map((s, i) => (
                  <button
                    key={s.line1}
                    className={`mode stk${i === stakeIdx ? ' act' : ''}`}
                    onClick={() => setStakeIdx(i)}
                  >
                    {s.line1}
                    <br />
                    {s.line2}
                  </button>
                ))}
              </div>
            </div>
            <p className="sim-note" dangerouslySetInnerHTML={{ __html: t.simNoteHtml }} />
          </div>

          <div className={`sim-panel out${danger ? ' liq-flash' : ''}`}>
            <div className="sim-h">
              <span>POSITION</span>
              <span>OUT</span>
            </div>
            <div className="orow">
              <span className="k">COLLATERAL VALUE</span>
              <span className="v nvc">
                ${colUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="orow">
              <span className="k">EFFECTIVE MAX LTV</span>
              <span className="v" style={{ fontSize: '22px' }}>
                {(ltv * 100).toFixed(0)}%
              </span>
            </div>
            <div className="orow">
              <span className="k">USDG BORROWED</span>
              <span className="v big">
                ${borrowed.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="orow">
              <span className="k">LIQUIDATION PRICE</span>
              <span className="v">{borrowed > 0 ? `$${liqPx.toFixed(2)}` : '—'}</span>
            </div>
            <div className="hf-bar">
              <div className="hf-fill" style={{ width: `${hfWidth}%` }} />
            </div>
            <div className="hf-scale">
              <span>LIQUIDATION</span>
              <span>
                HF <b style={{ color: 'var(--paper)' }}>{hf > 9 ? '9+' : hf.toFixed(2)}</b>
              </span>
              <span>KUDAN · 9D</span>
            </div>
            <div className="rank-out">
              <div className={`rk${danger ? ' bad' : ''}`}>{rankKj}</div>
              <div className="rd">
                <b>{rankName}</b>
                <br />
                <span>{rankDesc}</span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
