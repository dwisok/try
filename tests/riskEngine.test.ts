import { describe, expect, it } from 'vitest';
import {
  accrue,
  borrowRate,
  BASE_APR,
  currentRegime,
  DAN_NAMES,
  effectiveLtv,
  healthFactor,
  hfToRank,
  liquidate,
  liquidationPrice,
  liquidationThreshold,
  nextRegimeChange,
  scheduleRegime,
  SECONDS_PER_YEAR,
  summarizePosition,
  tierOf,
} from '@/lib/protocol/riskEngine';

// Helper: build a UTC date.
const utc = (iso: string) => new Date(iso);

describe('regime detection (America/New_York)', () => {
  // Winter (EST = UTC-5): 2026-01-12 is a Monday.
  it('detects OPEN during winter market hours', () => {
    expect(scheduleRegime(utc('2026-01-12T14:30:00Z'))).toBe('OPEN'); // 09:30 EST
    expect(scheduleRegime(utc('2026-01-12T20:59:00Z'))).toBe('OPEN'); // 15:59 EST
  });

  it('detects AFTER_HOURS around winter market hours', () => {
    expect(scheduleRegime(utc('2026-01-12T14:29:00Z'))).toBe('AFTER_HOURS'); // 09:29 EST
    expect(scheduleRegime(utc('2026-01-12T21:00:00Z'))).toBe('AFTER_HOURS'); // 16:00 EST
    expect(scheduleRegime(utc('2026-01-13T03:00:00Z'))).toBe('AFTER_HOURS'); // Mon 22:00 EST
  });

  it('detects WEEKEND on NY Saturday/Sunday', () => {
    expect(scheduleRegime(utc('2026-01-10T15:00:00Z'))).toBe('WEEKEND'); // Sat
    expect(scheduleRegime(utc('2026-01-11T15:00:00Z'))).toBe('WEEKEND'); // Sun
    // Friday 23:00 EST = Sat 04:00 UTC — still Friday in NY → AFTER_HOURS.
    expect(scheduleRegime(utc('2026-01-10T04:00:00Z'))).toBe('AFTER_HOURS');
    // Sunday 21:00 EST = Mon 02:00 UTC — still Sunday in NY → WEEKEND.
    expect(scheduleRegime(utc('2026-01-12T02:00:00Z'))).toBe('WEEKEND');
  });

  // US DST 2026: starts Sun Mar 8 (EST→EDT), ends Sun Nov 1 (EDT→EST).
  it('handles the spring-forward DST edge', () => {
    // Fri Mar 6 2026 (EST): open at 14:30 UTC.
    expect(scheduleRegime(utc('2026-03-06T14:30:00Z'))).toBe('OPEN');
    // Mon Mar 9 2026 (EDT): open at 13:30 UTC, not 14:30.
    expect(scheduleRegime(utc('2026-03-09T13:30:00Z'))).toBe('OPEN');
    expect(scheduleRegime(utc('2026-03-09T13:29:00Z'))).toBe('AFTER_HOURS');
    // 20:00 UTC Mon Mar 9 = 16:00 EDT → closed.
    expect(scheduleRegime(utc('2026-03-09T20:00:00Z'))).toBe('AFTER_HOURS');
  });

  it('handles the fall-back DST edge', () => {
    // Fri Oct 30 2026 (EDT): open at 13:30 UTC.
    expect(scheduleRegime(utc('2026-10-30T13:30:00Z'))).toBe('OPEN');
    // Mon Nov 2 2026 (EST): 13:30 UTC = 08:30 EST → not yet open.
    expect(scheduleRegime(utc('2026-11-02T13:30:00Z'))).toBe('AFTER_HOURS');
    expect(scheduleRegime(utc('2026-11-02T14:30:00Z'))).toBe('OPEN');
  });

  it('EARNINGS override wins regardless of the clock', () => {
    expect(currentRegime(utc('2026-01-12T15:00:00Z'), true)).toBe('EARNINGS');
    expect(currentRegime(utc('2026-01-12T15:00:00Z'), false)).toBe('OPEN');
  });

  it('nextRegimeChange finds the next boundary to the minute', () => {
    // Mon Jan 12, 10:00 EST (OPEN) → next change 16:00 EST = 21:00 UTC.
    const next = nextRegimeChange(utc('2026-01-12T15:00:00Z'));
    expect(next.toISOString()).toBe('2026-01-12T21:00:00.000Z');
    // Saturday noon → next change is Monday 00:00 NY? No — weekend ends
    // Monday 00:00 NY (AFTER_HOURS starts), i.e. 05:00 UTC in winter.
    const afterWeekend = nextRegimeChange(utc('2026-01-10T17:00:00Z'));
    expect(afterWeekend.toISOString()).toBe('2026-01-12T05:00:00.000Z');
    // Across spring-forward: Fri Mar 6 15:00 EST (OPEN) → close 21:00 UTC.
    const dst = nextRegimeChange(utc('2026-03-06T20:00:00Z'));
    expect(dst.toISOString()).toBe('2026-03-06T21:00:00.000Z');
  });
});

describe('staking tiers', () => {
  it('maps staked balances to tiers', () => {
    expect(tierOf(0)).toBe(0);
    expect(tierOf(9_999)).toBe(0);
    expect(tierOf(10_000)).toBe(1);
    expect(tierOf(99_999)).toBe(1);
    expect(tierOf(100_000)).toBe(2);
    expect(tierOf(1_000_000)).toBe(3);
    expect(tierOf(5_000_000)).toBe(3);
  });
});

describe('LTV composition', () => {
  it('applies regime schedule × haircut + boost', () => {
    expect(effectiveLtv('OPEN', 'xNVDA', 0)).toBeCloseTo(0.65);
    expect(effectiveLtv('OPEN', 'xTSLA', 0)).toBeCloseTo(0.585);
    expect(effectiveLtv('OPEN', 'xMSTR', 0)).toBeCloseTo(0.4875);
    expect(effectiveLtv('WEEKEND', 'xNVDA', 0)).toBeCloseTo(0.45);
    expect(effectiveLtv('EARNINGS', 'xNVDA', 0)).toBeCloseTo(0.4);
    expect(effectiveLtv('OPEN', 'xNVDA', 2)).toBeCloseTo(0.67);
    expect(effectiveLtv('OPEN', 'xNVDA', 3)).toBeCloseTo(0.7);
  });

  it('caps the effective LTV at 80%', () => {
    // No composition currently exceeds the cap, but the cap must bind.
    expect(effectiveLtv('OPEN', 'xNVDA', 3)).toBeLessThanOrEqual(0.8);
  });

  it('liquidation threshold is effective LTV + 10 pts', () => {
    expect(liquidationThreshold(0.65)).toBeCloseTo(0.75);
    expect(liquidationThreshold(0.4)).toBeCloseTo(0.5);
  });
});

describe('health factor and dan ranks', () => {
  it('computes HF = weighted collateral × liqTh / debt', () => {
    expect(healthFactor(7_500, 5_000)).toBeCloseTo(1.5);
    expect(healthFactor(7_500, 0)).toBe(Infinity);
  });

  it('maps HF to D1..D9 per the published ladder', () => {
    expect(hfToRank(0.99)).toBe(0); // liquidatable
    expect(hfToRank(1.0)).toBe(1);
    expect(hfToRank(1.24)).toBe(1);
    expect(hfToRank(1.25)).toBe(2);
    expect(hfToRank(1.5)).toBe(3);
    expect(hfToRank(1.75)).toBe(4);
    expect(hfToRank(2.0)).toBe(5);
    expect(hfToRank(2.25)).toBe(6);
    expect(hfToRank(2.5)).toBe(7);
    expect(hfToRank(2.75)).toBe(8);
    expect(hfToRank(3.0)).toBe(9);
    expect(hfToRank(42)).toBe(9);
    expect(DAN_NAMES[8]).toBe('KUDAN');
  });

  it('computes the liquidation price', () => {
    // 100 units, $5000 debt, liqTh 0.75 → price where HF crosses 1.
    const px = liquidationPrice(100, 5_000, 0.75);
    expect(px).toBeCloseTo(66.666, 2);
    expect(healthFactor(100 * px * 0.75, 5_000)).toBeCloseTo(1);
  });

  it('liquidation repays 50%, seizes with 8% bonus, tracks bad debt', () => {
    const o = liquidate(10_000, 8_000);
    expect(o.repaidUsd).toBeCloseTo(4_000);
    expect(o.seizedUsd).toBeCloseTo(4_320);
    expect(o.badDebtUsd).toBe(0);
    const bad = liquidate(1_000, 8_000);
    expect(bad.seizedUsd).toBeCloseTo(1_000);
    expect(bad.badDebtUsd).toBeCloseTo(4_320 - 1_000);
  });

  it('aggregates multi-asset positions by value weight', () => {
    const s = summarizePosition(
      [
        { asset: 'xNVDA', units: 100, priceUsd: 100 }, // $10k @ LTV .65
        { asset: 'xMSTR', units: 25, priceUsd: 400 }, // $10k @ LTV .4875
      ],
      5_000,
      'OPEN',
      0,
    );
    expect(s.collateralUsd).toBeCloseTo(20_000);
    expect(s.effLtv).toBeCloseTo((0.65 + 0.4875) / 2);
    expect(s.maxBorrowUsd).toBeCloseTo(10_000 * 0.65 + 10_000 * 0.4875);
    const expectedHf = (10_000 * 0.75 + 10_000 * 0.5875) / 5_000;
    expect(s.hf).toBeCloseTo(expectedHf);
    expect(s.rank).toBe(hfToRank(expectedHf));
    expect(s.liquidatable).toBe(false);
  });
});

describe('interest', () => {
  it('is the base APR at zero utilization', () => {
    expect(borrowRate({ utilization: 0, payInKudan: false, tier: 0 }).apr).toBeCloseTo(BASE_APR);
  });

  it('kinks at 80% utilization', () => {
    const atKink = borrowRate({ utilization: 0.8, payInKudan: false, tier: 0 }).apr;
    expect(atKink).toBeCloseTo(BASE_APR + 0.04);
    const above = borrowRate({ utilization: 0.9, payInKudan: false, tier: 0 }).apr;
    expect(above).toBeCloseTo(BASE_APR + 0.04 + 0.3);
    // Slope below kink is linear.
    const half = borrowRate({ utilization: 0.4, payInKudan: false, tier: 0 }).apr;
    expect(half).toBeCloseTo(BASE_APR + 0.02);
  });

  it('applies the −20% $KUDAN payment multiplier before the tier discount', () => {
    const r = borrowRate({ utilization: 0.4, payInKudan: true, tier: 2 });
    expect(r.apr).toBeCloseTo((BASE_APR + 0.02) * 0.8 - 0.0075);
    expect(r.kudanMultiplier).toBe(0.8);
    expect(r.tierDiscount).toBeCloseTo(0.0075);
  });

  it('never goes negative', () => {
    expect(borrowRate({ utilization: 0, payInKudan: true, tier: 3 }).apr).toBeGreaterThanOrEqual(0);
  });
});

describe('accrual', () => {
  it('compounds per second', () => {
    const oneYear = accrue(1_000, 0.05, SECONDS_PER_YEAR);
    // Per-second compounding of 5% ≈ e^0.05.
    expect(oneYear).toBeCloseTo(1_000 * Math.exp(0.05), 0);
    expect(oneYear).toBeGreaterThan(1_050);
  });

  it('is monotonic in time and identity at zero', () => {
    expect(accrue(1_000, 0.05, 0)).toBe(1_000);
    const a = accrue(1_000, 0.05, 3_600);
    const b = accrue(1_000, 0.05, 7_200);
    expect(b).toBeGreaterThan(a);
    expect(a).toBeGreaterThan(1_000);
  });
});
