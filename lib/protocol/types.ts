import type { AssetSymbol, Regime } from './riskEngine';

/** Protocol modes. DEMO = MockProtocol, LIVE = LiveProtocol. */
export type ProtocolMode = 'demo' | 'live';

export type Rail = 'SOL' | 'RH';

export interface MarketInfo {
  symbol: AssetSymbol;
  name: string;
  rail: Rail;
  priceUsd: number;
  /** 24h change, decimal (0.012 = +1.2%). */
  change24h: number;
  /** Fraction of the regime schedule granted (1 = 100%). */
  haircut: number;
  /** Regime-adjusted max LTV right now, decimal. */
  maxLtvNow: number;
  supplyCapUsd: number;
  suppliedUsd: number;
  utilization: number;
  borrowApr: number;
  /** Last ~100 price ticks for the drawer sparkline. */
  sparkline: number[];
}

export interface CollateralPosition {
  asset: AssetSymbol;
  units: number;
  priceUsd: number;
  valueUsd: number;
  liquidationPriceUsd: number;
}

export interface Position {
  collaterals: CollateralPosition[];
  collateralUsd: number;
  debtUsd: number;
  /** Effective (value-weighted) max LTV, decimal. */
  effLtv: number;
  liqTh: number;
  maxBorrowUsd: number;
  hf: number;
  rank: number;
  rankName: string;
  liquidatable: boolean;
  netApr: number;
  payInKudan: boolean;
}

export interface RegimeInfo {
  regime: Regime;
  ltv: number;
  /** UTC instant of the next schedule change. */
  nextChange: Date;
  earningsArmed: boolean;
}

export interface StakeInfo {
  balance: number;
  staked: number;
  tier: number;
  tierName: string | null;
  ltvBoost: number;
  rateDiscount: number;
  /** Pending unstake, if any. */
  cooldown: { amount: number; unlocksAt: number } | null;
}

export type ActivityKind =
  | 'deposit'
  | 'withdraw'
  | 'borrow'
  | 'repay'
  | 'bridge'
  | 'stake'
  | 'unstake'
  | 'liquidation';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  summary: string;
  hash: string;
  timestamp: number;
}

export interface TxResult {
  hash: string;
}

export interface BridgeQuote {
  asset: AssetSymbol;
  amount: number;
  /** Fee denominated in $KUDAN, after tier rebate. */
  feeKudan: number;
  feeKudanBeforeRebate: number;
  /** Estimated seconds for the LayerZero message. */
  etaSeconds: number;
  destination: string;
}

export type BridgePhase = 'locked' | 'inflight' | 'minted';

export interface KudanProtocol {
  readonly mode: ProtocolMode;
  getMarkets(): Promise<MarketInfo[]>;
  getPosition(): Promise<Position>;
  getRegime(): Promise<RegimeInfo>;
  getStake(): Promise<StakeInfo>;
  deposit(asset: AssetSymbol, units: number): Promise<TxResult>;
  withdraw(asset: AssetSymbol, units: number): Promise<TxResult>;
  borrow(amountUsd: number): Promise<TxResult>;
  repay(amountUsd: number): Promise<TxResult>;
  /** Bridge xStocks from Solana; onPhase fires at each LayerZero stage. */
  bridge(
    asset: AssetSymbol,
    amount: number,
    onPhase?: (phase: BridgePhase) => void,
  ): Promise<TxResult>;
  quoteBridge(asset: AssetSymbol, amount: number): Promise<BridgeQuote>;
  stake(amount: number): Promise<TxResult>;
  unstake(amount: number): Promise<TxResult>;
  setPayInKudan(on: boolean): Promise<void>;
  getActivity(): Promise<ActivityItem[]>;
}
