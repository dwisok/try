/**
 * KUDAN risk engine — pure functions, single source of truth for all
 * risk math in the app (simulator, dashboard, borrow panel) and the
 * behavioral spec for the Solidity contracts.
 *
 * All rates/LTVs are decimals (0.65 = 65%). All times are UTC Dates;
 * market-hours logic is evaluated in America/New_York via Intl, which
 * handles DST transitions natively.
 */

// ─── Regimes ────────────────────────────────────────────────────────────────

export type Regime = 'OPEN' | 'AFTER_HOURS' | 'WEEKEND' | 'EARNINGS';

export const REGIME_LTV: Record<Regime, number> = {
  OPEN: 0.65,
  AFTER_HOURS: 0.55,
  WEEKEND: 0.45,
  EARNINGS: 0.4,
};

interface NyClock {
  /** 0 = Sunday … 6 = Saturday */
  day: number;
  /** minutes since NY midnight */
  minutes: number;
}

const NY_WEEKDAYS: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const nyFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function nyClock(date: Date): NyClock {
  const parts = nyFormatter.formatToParts(date);
  let weekday = '';
  let hour = 0;
  let minute = 0;
  for (const p of parts) {
    if (p.type === 'weekday') weekday = p.value;
    else if (p.type === 'hour') hour = Number(p.value) % 24; // '24' at midnight in some ICU versions
    else if (p.type === 'minute') minute = Number(p.value);
  }
  return { day: NY_WEEKDAYS[weekday] ?? 0, minutes: hour * 60 + minute };
}

const MARKET_OPEN_MIN = 9 * 60 + 30; // 09:30
const MARKET_CLOSE_MIN = 16 * 60; // 16:00

/** Regime from the weekly clock alone (no earnings override). */
export function scheduleRegime(date: Date): Exclude<Regime, 'EARNINGS'> {
  const { day, minutes } = nyClock(date);
  if (day === 0 || day === 6) return 'WEEKEND';
  if (minutes >= MARKET_OPEN_MIN && minutes < MARKET_CLOSE_MIN) return 'OPEN';
  return 'AFTER_HOURS';
}

/** Current regime; an armed earnings window overrides the schedule. */
export function currentRegime(date: Date, earningsArmed = false): Regime {
  return earningsArmed ? 'EARNINGS' : scheduleRegime(date);
}

/**
 * Next instant (minute precision) at which the schedule regime changes.
 * Coarse 30-min forward scan, then binary search down to the minute.
 * DST-safe because every probe re-reads the NY wall clock via Intl.
 */
export function nextRegimeChange(date: Date): Date {
  const start = scheduleRegime(date);
  const STEP = 30 * 60 * 1000;
  let lo = date.getTime();
  let hi = lo;
  // Longest run of a single regime is the weekend (< 64h); scan up to 7 days.
  for (let i = 1; i <= (7 * 24 * 60) / 30; i++) {
    hi = date.getTime() + i * STEP;
    if (scheduleRegime(new Date(hi)) !== start) break;
    lo = hi;
  }
  // Binary search the boundary to the minute.
  while (hi - lo > 60 * 1000) {
    const mid = lo + Math.max(60000, Math.floor((hi - lo) / 2 / 60000) * 60000);
    if (scheduleRegime(new Date(mid)) === start) lo = mid;
    else hi = mid;
  }
  return new Date(hi);
}

// ─── Assets & haircuts ──────────────────────────────────────────────────────

/** Solana xStocks (bridged via LayerZero). */
export type XStockSymbol = 'xNVDA' | 'xAAPL' | 'xTSLA' | 'xMSTR';
/** Robinhood Stock Tokens (native, no bridge). */
export type NativeSymbol = 'NVDA' | 'AAPL' | 'TSLA' | 'MSTR';
export type AssetSymbol = XStockSymbol | NativeSymbol;

/**
 * Fraction of the regime LTV schedule the asset is granted. Native Stock
 * Tokens mirror the xStock haircut of the same underlying equity.
 */
export const HAIRCUT: Record<AssetSymbol, number> = {
  xNVDA: 1,
  xAAPL: 1,
  xTSLA: 0.9,
  xMSTR: 0.75,
  NVDA: 1,
  AAPL: 1,
  TSLA: 0.9,
  MSTR: 0.75,
};

// ─── $KUDAN staking tiers ───────────────────────────────────────────────────

/** Minimum staked $KUDAN per tier (tier = index + 1). */
export const TIER_THRESHOLDS = [10_000, 100_000, 1_000_000] as const;
export const TIER_NAMES = ['SHODAN', 'GODAN', 'KUDAN'] as const;
/** LTV boost in decimal points per tier (index 0 = no tier). */
export const TIER_LTV_BOOST = [0, 0, 0.02, 0.05] as const;
/** APR discount in decimal points per tier (index 0 = no tier). */
export const TIER_RATE_DISCOUNT = [0, 0, 0.0075, 0.015] as const;

/** 0 = no tier, 1..3 = SHODAN/GODAN/KUDAN. */
export function tierOf(stakedKudan: number): number {
  let tier = 0;
  for (let i = 0; i < TIER_THRESHOLDS.length; i++) {
    if (stakedKudan >= TIER_THRESHOLDS[i]) tier = i + 1;
  }
  return tier;
}

// ─── LTV composition ────────────────────────────────────────────────────────

export const MAX_EFFECTIVE_LTV = 0.8;
export const LIQUIDATION_BUFFER = 0.1; // liq threshold = eff LTV + 10 pts
export const LIQUIDATION_PENALTY = 0.08; // keeper bonus
export const CLOSE_FACTOR = 0.5; // max share of debt repaid per liquidation

/** effective LTV = regime schedule × asset haircut + staking boost, capped. */
export function effectiveLtv(regime: Regime, asset: AssetSymbol, tier: number): number {
  const boost = TIER_LTV_BOOST[Math.max(0, Math.min(TIER_LTV_BOOST.length - 1, tier))];
  return Math.min(MAX_EFFECTIVE_LTV, REGIME_LTV[regime] * HAIRCUT[asset] + boost);
}

export function liquidationThreshold(effLtv: number): number {
  return effLtv + LIQUIDATION_BUFFER;
}

// ─── Health factor & dan ranks ──────────────────────────────────────────────

export const DAN_NAMES = [
  'SHODAN',
  'NIDAN',
  'SANDAN',
  'YONDAN',
  'GODAN',
  'ROKUDAN',
  'NANADAN',
  'HACHIDAN',
  'KUDAN',
] as const;

/** HF = Σ(collateral_i × liqTh_i) / debt. Infinity when debt-free. */
export function healthFactor(weightedCollateralUsd: number, debtUsd: number): number {
  if (debtUsd <= 0) return Infinity;
  return weightedCollateralUsd / debtUsd;
}

/** 0 = liquidatable (HF < 1), 1..9 = D1..D9. D1: 1.00–1.25 … D9: 3.00+. */
export function hfToRank(hf: number): number {
  if (hf < 1) return 0;
  return Math.min(9, Math.floor((hf - 1) / 0.25) + 1);
}

/** Collateral price at which the position crosses HF = 1. */
export function liquidationPrice(units: number, debtUsd: number, liqTh: number): number {
  if (units <= 0 || debtUsd <= 0) return 0;
  return debtUsd / (units * liqTh);
}

export interface LiquidationOutcome {
  repaidUsd: number;
  seizedUsd: number;
  badDebtUsd: number;
}

/**
 * One liquidation step: repay up to CLOSE_FACTOR of debt, seize repaid
 * value + penalty. Bad debt is whatever the collateral cannot cover.
 */
export function liquidate(collateralUsd: number, debtUsd: number): LiquidationOutcome {
  const repaidUsd = debtUsd * CLOSE_FACTOR;
  const seizedUsd = Math.min(collateralUsd, repaidUsd * (1 + LIQUIDATION_PENALTY));
  const badDebtUsd = Math.max(0, repaidUsd * (1 + LIQUIDATION_PENALTY) - collateralUsd);
  return { repaidUsd, seizedUsd, badDebtUsd };
}

// ─── Interest ───────────────────────────────────────────────────────────────

export const BASE_APR = 0.0421;
export const KINK_UTILIZATION = 0.8;
export const SLOPE_BELOW_KINK = 0.04; // +4 pts from 0 → kink
export const SLOPE_ABOVE_KINK = 0.6; // +60 pts from kink → 100%
export const KUDAN_PAYMENT_MULTIPLIER = 0.8; // −20% when paid in $KUDAN
export const SECONDS_PER_YEAR = 365 * 24 * 60 * 60;

export interface BorrowRateParams {
  utilization: number; // 0..1
  payInKudan: boolean;
  tier: number; // 0..3
}

export interface BorrowRateBreakdown {
  baseApr: number;
  utilizationApr: number;
  scheduleApr: number; // base + utilization
  kudanMultiplier: number; // 1 or 0.8
  tierDiscount: number;
  apr: number; // final
}

export function borrowRate({ utilization, payInKudan, tier }: BorrowRateParams): BorrowRateBreakdown {
  const u = Math.max(0, Math.min(1, utilization));
  const utilizationApr =
    u <= KINK_UTILIZATION
      ? (u / KINK_UTILIZATION) * SLOPE_BELOW_KINK
      : SLOPE_BELOW_KINK + ((u - KINK_UTILIZATION) / (1 - KINK_UTILIZATION)) * SLOPE_ABOVE_KINK;
  const scheduleApr = BASE_APR + utilizationApr;
  const kudanMultiplier = payInKudan ? KUDAN_PAYMENT_MULTIPLIER : 1;
  const tierDiscount =
    TIER_RATE_DISCOUNT[Math.max(0, Math.min(TIER_RATE_DISCOUNT.length - 1, tier))];
  const apr = Math.max(0, scheduleApr * kudanMultiplier - tierDiscount);
  return { baseApr: BASE_APR, utilizationApr, scheduleApr, kudanMultiplier, tierDiscount, apr };
}

/** Per-second compounded debt growth. */
export function accrue(principal: number, apr: number, seconds: number): number {
  if (principal <= 0 || apr <= 0 || seconds <= 0) return principal;
  return principal * Math.pow(1 + apr / SECONDS_PER_YEAR, seconds);
}

// ─── Position summary (aggregate, multi-asset) ─────────────────────────────

export interface CollateralInput {
  asset: AssetSymbol;
  units: number;
  priceUsd: number;
}

export interface PositionSummary {
  collateralUsd: number;
  debtUsd: number;
  /** Value-weighted effective LTV across collaterals. */
  effLtv: number;
  liqTh: number;
  maxBorrowUsd: number;
  hf: number;
  rank: number; // 0 liquidatable, 1..9
  rankName: string; // DAN_NAMES[rank-1] or 'SEISAN'
  liquidatable: boolean;
}

export function summarizePosition(
  collaterals: CollateralInput[],
  debtUsd: number,
  regime: Regime,
  tier: number,
): PositionSummary {
  let collateralUsd = 0;
  let weightedLtv = 0;
  let weightedLiq = 0;
  for (const c of collaterals) {
    const usd = c.units * c.priceUsd;
    const ltv = effectiveLtv(regime, c.asset, tier);
    collateralUsd += usd;
    weightedLtv += usd * ltv;
    weightedLiq += usd * liquidationThreshold(ltv);
  }
  const effLtv = collateralUsd > 0 ? weightedLtv / collateralUsd : 0;
  const liqTh = collateralUsd > 0 ? weightedLiq / collateralUsd : 0;
  const hf = healthFactor(weightedLiq, debtUsd);
  const rank = hfToRank(hf);
  return {
    collateralUsd,
    debtUsd,
    effLtv,
    liqTh,
    maxBorrowUsd: weightedLtv,
    hf,
    rank,
    rankName: rank === 0 ? 'SEISAN' : DAN_NAMES[rank - 1],
    liquidatable: debtUsd > 0 && hf < 1,
  };
}
