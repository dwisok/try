'use client';

import { useEffect, useMemo, useState } from 'react';
import { runTx, useAppStore } from '@/lib/store';
import { useAppLang } from '@/lib/useAppLang';
import { errorMessage } from '@/lib/i18nApp';
import NumberFlow from '@/components/app/NumberFlow';
import {
  borrowRate,
  TIER_LTV_BOOST,
  TIER_NAMES,
  TIER_RATE_DISCOUNT,
  TIER_THRESHOLDS,
  tierOf,
} from '@/lib/protocol/riskEngine';

const TIER_KANJI = ['初', '五', '九'];

function fmtK(n: number): string {
  return n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1_000}K`;
}

export default function Stake() {
  const { ta } = useAppLang();
  const stakeInfo = useAppStore((s) => s.stakeInfo);
  const position = useAppStore((s) => s.position);
  const markets = useAppStore((s) => s.markets);
  const protocol = useAppStore((s) => s.protocol);

  const [tab, setTab] = useState<'stake' | 'unstake'>('stake');
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const amount = Number(raw) || 0;

  const preview = useMemo(() => {
    if (!stakeInfo || !position) return null;
    const delta = tab === 'stake' ? amount : -amount;
    const newStaked = Math.max(0, stakeInfo.staked + delta);
    const newTier = tierOf(newStaked);
    const avgUtil =
      markets.length > 0 ? markets.reduce((a, m) => a + m.utilization, 0) / markets.length : 0;
    const before = borrowRate({
      utilization: avgUtil,
      payInKudan: position.payInKudan,
      tier: stakeInfo.tier,
    });
    const after = borrowRate({
      utilization: avgUtil,
      payInKudan: position.payInKudan,
      tier: newTier,
    });
    return {
      newTier,
      ltvBefore: TIER_LTV_BOOST[stakeInfo.tier],
      ltvAfter: TIER_LTV_BOOST[newTier],
      aprBefore: before.apr,
      aprAfter: after.apr,
    };
  }, [stakeInfo, position, markets, amount, tab]);

  if (!stakeInfo || !preview) {
    return (
      <div className="viewfade">
        <div className="sec-title">{ta.stTitle}</div>
        <div className="skel" style={{ height: 340 }} />
      </div>
    );
  }

  const maxAmount = tab === 'stake' ? stakeInfo.balance : stakeInfo.staked;
  const valid = amount > 0 && amount <= maxAmount;
  const cooldownLeft = stakeInfo.cooldown ? stakeInfo.cooldown.unlocksAt - now : 0;

  const submit = () => {
    setBusy(true);
    void runTx(
      {
        pending: ta.txPending,
        success: `${tab === 'stake' ? ta.stStake : ta.stUnstake} · ${ta.txConfirmed}`,
        error: (code) => `${ta.txFailed} — ${errorMessage(ta, code)}`,
      },
      () => (tab === 'stake' ? protocol.stake(amount) : protocol.unstake(amount)),
    ).then(() => {
      setBusy(false);
      setRaw('');
    });
  };

  return (
    <div className="viewfade" style={{ maxWidth: 820 }}>
      <div className="sec-title">{ta.stTitle}</div>

      <div className="cards-row" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="acard">
          <div className="k">{ta.stBalance}</div>
          <div className="v">
            <NumberFlow value={stakeInfo.balance} decimals={0} />
          </div>
          <div className="sub">$KUDAN</div>
        </div>
        <div className="acard">
          <div className="k">{ta.stStaked}</div>
          <div className="v nvc">
            <NumberFlow value={stakeInfo.staked} decimals={0} />
          </div>
          <div className="sub">$KUDAN</div>
        </div>
        <div className="acard">
          <div className="k">{ta.stTier}</div>
          <div className="v">{stakeInfo.tierName ?? ta.stNone}</div>
          <div className="sub">
            +{(stakeInfo.ltvBoost * 100).toFixed(0)} pts LTV · −
            {(stakeInfo.rateDiscount * 100).toFixed(2)}% APR
          </div>
        </div>
      </div>

      <div className="tiers">
        {TIER_NAMES.map((name, i) => {
          const tier = i + 1;
          const cur = stakeInfo.tier === tier;
          return (
            <div key={name} className={`tier-card${cur ? ' cur' : ''}`}>
              <div className="jp">{TIER_KANJI[i]}</div>
              <h4>{name}</h4>
              <div className="kvrow">
                <span>{ta.stThreshold}</span>
                <b>{fmtK(TIER_THRESHOLDS[i])} $KUDAN</b>
              </div>
              <div className="kvrow">
                <span>{ta.stLtvBoost}</span>
                <b className="nvc">+{(TIER_LTV_BOOST[tier] * 100).toFixed(0)} pts</b>
              </div>
              <div className="kvrow">
                <span>{ta.stRateCut}</span>
                <b className="rhc">−{(TIER_RATE_DISCOUNT[tier] * 100).toFixed(2)}%</b>
              </div>
            </div>
          );
        })}
      </div>

      <div className="acard" style={{ padding: 26 }}>
        <div className="aseg">
          <button className={tab === 'stake' ? 'act' : ''} onClick={() => setTab('stake')}>
            {ta.stStake}
          </button>
          <button className={tab === 'unstake' ? 'act' : ''} onClick={() => setTab('unstake')}>
            {ta.stUnstake}
          </button>
        </div>

        <div className="afield">
          <label>
            <span>$KUDAN</span>
            <span>
              {ta.boMax} {maxAmount.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </label>
          <div className="inrow">
            <input
              type="number"
              min="0"
              step="any"
              value={raw}
              placeholder="0"
              onChange={(e) => setRaw(e.target.value)}
            />
            <button className="maxb" onClick={() => setRaw(String(maxAmount))}>
              {ta.boMax}
            </button>
          </div>
        </div>

        {stakeInfo.cooldown && cooldownLeft > 0 && (
          <div className="kvrow" style={{ marginBottom: 12 }}>
            <span>{ta.stCooldown}</span>
            <b>
              {stakeInfo.cooldown.amount.toLocaleString()} $KUDAN · {ta.stCooldownUntil}{' '}
              {Math.ceil(cooldownLeft / 3_600_000)}h
            </b>
          </div>
        )}

        <div className="sec-title">{ta.stEffect}</div>
        <div className="kvrow">
          <span>{ta.stLtvBoost}</span>
          <span>
            <span style={{ color: 'var(--dim)' }}>
              {ta.stBefore} +{(preview.ltvBefore * 100).toFixed(0)} pts
            </span>{' '}
            →{' '}
            <b className={preview.ltvAfter >= preview.ltvBefore ? 'rhc' : 'bad'}>
              {ta.stAfter} +{(preview.ltvAfter * 100).toFixed(0)} pts
            </b>
          </span>
        </div>
        <div className="kvrow">
          <span>{ta.mktApr}</span>
          <span>
            <span style={{ color: 'var(--dim)' }}>
              {ta.stBefore} {(preview.aprBefore * 100).toFixed(2)}%
            </span>{' '}
            →{' '}
            <b className={preview.aprAfter <= preview.aprBefore ? 'rhc' : 'bad'}>
              {ta.stAfter} {(preview.aprAfter * 100).toFixed(2)}%
            </b>
          </span>
        </div>

        <button
          className="abtn"
          style={{ width: '100%', marginTop: 18 }}
          disabled={!valid || busy || (tab === 'unstake' && stakeInfo.cooldown !== null)}
          onClick={submit}
        >
          {tab === 'stake' ? ta.stStake : ta.stUnstake}
        </button>
      </div>
    </div>
  );
}
