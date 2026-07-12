/**
 * Pure risk-engine math, extracted 1:1 from the original page script.
 */

export const LIQ_BONUS = 1.08;

export const RANK_NAMES = [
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

export const HF_RANGES = [
  '1.00–1.25',
  '1.25–1.50',
  '1.50–1.75',
  '1.75–2.00',
  '2.00–2.25',
  '2.25–2.50',
  '2.50–2.75',
  '2.75–3.00',
  '3.00+',
] as const;

export interface Asset {
  ticker: string;
  px: number;
  /** volatility haircut, % of the regime LTV schedule (100 = none) */
  cap: number;
  priceLabel: string;
}

export const ASSETS: readonly Asset[] = [
  { ticker: 'xNVDA', px: 184.62, cap: 100, priceLabel: '$184.62' },
  { ticker: 'xTSLA', px: 342.1, cap: 90, priceLabel: '$342.10' },
  { ticker: 'xAAPL', px: 254.3, cap: 100, priceLabel: '$254.30' },
  { ticker: 'xMSTR', px: 415.75, cap: 75, priceLabel: '$415.75' },
];

export interface Regime {
  /** max LTV of the schedule, in percent */
  ltv: number;
  label: string;
  warn: boolean;
}

export const REGIMES: readonly Regime[] = [
  { ltv: 65, label: 'MARKET', warn: false },
  { ltv: 55, label: 'AFTER-HRS', warn: false },
  { ltv: 45, label: 'WEEKEND', warn: false },
  { ltv: 40, label: 'EARNINGS', warn: true },
];

export interface StakeTier {
  /** LTV boost in percent */
  boost: number;
  /** borrow-rate cut in percent (display only) */
  rateCut: number;
  line1: string;
  line2: string;
}

export const STAKE_TIERS: readonly StakeTier[] = [
  { boost: 0, rateCut: 0, line1: 'NONE', line2: 'BASE' },
  { boost: 2, rateCut: 0.75, line1: 'GODAN', line2: '+2% LTV' },
  { boost: 5, rateCut: 1.5, line1: 'KUDAN', line2: '+5% LTV' },
];

export function hfToRank(hf: number): number {
  if (hf < 1) return 0;
  return Math.min(9, Math.floor((hf - 1) / 0.25) + 1);
}

export interface SimInputs {
  asset: Asset;
  /** deposited units of the asset */
  dep: number;
  /** borrow, % of max (0–100) */
  borPct: number;
  regime: Regime;
  stake: StakeTier;
}

export interface SimResult {
  /** effective max LTV (0–1): regime × asset haircut + $KUDAN boost, capped at 80% */
  ltv: number;
  liqTh: number;
  colUsd: number;
  maxBor: number;
  borrowed: number;
  hf: number;
  liqPx: number;
  rank: number;
  danger: boolean;
}

export function computeSim({ asset, dep, borPct, regime, stake }: SimInputs): SimResult {
  const regLTV = regime.ltv / 100;
  const volCap = asset.cap / 100;
  const stakeBoost = stake.boost / 100;
  const bp = borPct / 100;

  const ltv = Math.min(0.8, regLTV * volCap + stakeBoost); // regime × asset haircut + $KUDAN boost
  const liqTh = ltv + 0.1;
  const colUsd = dep * asset.px;
  const maxBor = colUsd * ltv;
  const borrowed = maxBor * bp;
  const hf = borrowed > 0 ? (colUsd * liqTh) / borrowed : 9.99;
  const liqPx = borrowed > 0 ? borrowed / (dep * liqTh) : 0;
  const rank = hfToRank(hf);
  const danger = hf < 1.05 && borrowed > 0;

  return { ltv, liqTh, colUsd, maxBor, borrowed, hf, liqPx, rank, danger };
}
