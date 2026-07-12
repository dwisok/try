import {
  accrue,
  borrowRate,
  currentRegime,
  effectiveLtv,
  HAIRCUT,
  liquidate,
  liquidationPrice,
  liquidationThreshold,
  nextRegimeChange,
  REGIME_LTV,
  summarizePosition,
  TIER_LTV_BOOST,
  TIER_NAMES,
  TIER_RATE_DISCOUNT,
  tierOf,
  type AssetSymbol,
  type XStockSymbol,
} from './riskEngine';
import type {
  ActivityItem,
  ActivityKind,
  BridgePhase,
  BridgeQuote,
  KudanProtocol,
  MarketInfo,
  Position,
  RegimeInfo,
  StakeInfo,
  TxResult,
} from './types';

/** Deterministic PRNG so demo price walks are reproducible per session. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TX_LATENCY_MS = 1500;
const SPARK_TICKS = 100;
const KUDAN_PRICE_USD = 0.5;
const BRIDGE_FEE_RATE = 0.001; // 0.1% of bridged value, paid in $KUDAN
const TIER_BRIDGE_REBATE = [0, 0.1, 0.25, 0.5] as const;
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const STORAGE_KEY = 'kudan.demo.state.v1';

interface UnderlyingSpec {
  ticker: 'NVDA' | 'AAPL' | 'TSLA' | 'MSTR';
  basePrice: number;
  vol: number;
}

const UNDERLYINGS: UnderlyingSpec[] = [
  { ticker: 'NVDA', basePrice: 184.62, vol: 0.0022 },
  { ticker: 'TSLA', basePrice: 342.1, vol: 0.0034 },
  { ticker: 'AAPL', basePrice: 254.3, vol: 0.0016 },
  { ticker: 'MSTR', basePrice: 415.75, vol: 0.0055 },
];

const X_OF: Record<UnderlyingSpec['ticker'], XStockSymbol> = {
  NVDA: 'xNVDA',
  AAPL: 'xAAPL',
  TSLA: 'xTSLA',
  MSTR: 'xMSTR',
};

export const ALL_ASSETS: AssetSymbol[] = [
  'xNVDA',
  'xTSLA',
  'xAAPL',
  'xMSTR',
  'NVDA',
  'TSLA',
  'AAPL',
  'MSTR',
];

export const ASSET_NAMES: Record<AssetSymbol, string> = {
  xNVDA: 'NVIDIA xStock',
  xAAPL: 'Apple xStock',
  xTSLA: 'Tesla xStock',
  xMSTR: 'Strategy xStock',
  NVDA: 'NVIDIA Stock Token',
  AAPL: 'Apple Stock Token',
  TSLA: 'Tesla Stock Token',
  MSTR: 'Strategy Stock Token',
};

interface DemoState {
  collaterals: Partial<Record<AssetSymbol, number>>;
  debtUsd: number;
  lastAccrualMs: number;
  payInKudan: boolean;
  kudanBalance: number;
  staked: number;
  cooldown: { amount: number; unlocksAt: number } | null;
  /** Solana-side xStock wallet balances (bridge source). */
  solBalances: Partial<Record<XStockSymbol, number>>;
  /** Robinhood-Chain-side wallet balances (deposit source). */
  rhBalances: Partial<Record<AssetSymbol, number>>;
  activity: ActivityItem[];
  earningsArmed: boolean;
}

function defaultState(): DemoState {
  return {
    collaterals: {},
    debtUsd: 0,
    lastAccrualMs: Date.now(),
    payInKudan: false,
    kudanBalance: 50_000,
    staked: 0,
    cooldown: null,
    solBalances: { xNVDA: 250, xTSLA: 120, xAAPL: 200, xMSTR: 40 },
    rhBalances: { NVDA: 100, AAPL: 150, TSLA: 80, MSTR: 25 },
    activity: [],
    earningsArmed: false,
  };
}

function loadState(): DemoState {
  if (typeof window === 'undefined') return defaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...(JSON.parse(raw) as Partial<DemoState>) };
  } catch {
    return defaultState();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class MockProtocol implements KudanProtocol {
  readonly mode = 'demo' as const;

  private state: DemoState;
  private rng: () => number;
  private prices: Record<UnderlyingSpec['ticker'], number>;
  private sparks: Record<UnderlyingSpec['ticker'], number[]>;
  private open24h: Record<UnderlyingSpec['ticker'], number>;
  private utils: Record<UnderlyingSpec['ticker'], number>;
  private hashCounter = 0;
  /** Set by the store when a simulated liquidation fires. */
  onLiquidation: ((item: ActivityItem) => void) | null = null;

  constructor(seed = 9) {
    this.state = loadState();
    this.rng = mulberry32(seed);
    this.prices = {} as MockProtocol['prices'];
    this.sparks = {} as MockProtocol['sparks'];
    this.open24h = {} as MockProtocol['open24h'];
    this.utils = { NVDA: 0.62, TSLA: 0.48, AAPL: 0.55, MSTR: 0.71 };
    for (const u of UNDERLYINGS) {
      let p = u.basePrice;
      const hist: number[] = [];
      for (let i = 0; i < SPARK_TICKS; i++) {
        p *= 1 + (this.rng() - 0.5) * 2 * u.vol;
        hist.push(p);
      }
      this.prices[u.ticker] = p;
      this.sparks[u.ticker] = hist;
      this.open24h[u.ticker] = hist[0];
    }
  }

  /** Advance the random walk one tick; called by the store on an interval. */
  tick(): void {
    for (const u of UNDERLYINGS) {
      const p = this.prices[u.ticker] * (1 + (this.rng() - 0.5) * 2 * u.vol);
      this.prices[u.ticker] = p;
      const s = this.sparks[u.ticker];
      s.push(p);
      if (s.length > SPARK_TICKS) s.shift();
      this.utils[u.ticker] = Math.min(
        0.98,
        Math.max(0.05, this.utils[u.ticker] + (this.rng() - 0.5) * 0.01),
      );
    }
    this.accrueDebt();
    this.checkLiquidation();
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  private priceOf(asset: AssetSymbol): number {
    const ticker = (asset.startsWith('x') ? asset.slice(1) : asset) as UnderlyingSpec['ticker'];
    return this.prices[ticker];
  }

  private fakeHash(): string {
    this.hashCounter += 1;
    let h = '0x';
    for (let i = 0; i < 64; i++) h += Math.floor(this.rng() * 16).toString(16);
    return h;
  }

  private log(kind: ActivityKind, summary: string): ActivityItem {
    const item: ActivityItem = {
      id: `${Date.now()}-${this.hashCounter}`,
      kind,
      summary,
      hash: this.fakeHash(),
      timestamp: Date.now(),
    };
    this.state.activity = [item, ...this.state.activity].slice(0, 50);
    return item;
  }

  private tier(): number {
    return tierOf(this.state.staked);
  }

  private currentApr(): number {
    const avgUtil =
      UNDERLYINGS.reduce((a, u) => a + this.utils[u.ticker], 0) / UNDERLYINGS.length;
    return borrowRate({
      utilization: avgUtil,
      payInKudan: this.state.payInKudan,
      tier: this.tier(),
    }).apr;
  }

  private accrueDebt(): void {
    const now = Date.now();
    const dt = (now - this.state.lastAccrualMs) / 1000;
    if (dt > 0 && this.state.debtUsd > 0) {
      this.state.debtUsd = accrue(this.state.debtUsd, this.currentApr(), dt);
    }
    this.state.lastAccrualMs = now;
    this.releaseCooldown();
    this.persist();
  }

  private releaseCooldown(): void {
    const cd = this.state.cooldown;
    if (cd && Date.now() >= cd.unlocksAt) {
      this.state.kudanBalance += cd.amount;
      this.state.cooldown = null;
      this.log('unstake', `Cooldown complete — ${cd.amount.toLocaleString()} $KUDAN released`);
    }
  }

  private regimeNow(): RegimeInfo {
    const now = new Date();
    const regime = currentRegime(now, this.state.earningsArmed);
    return {
      regime,
      ltv: REGIME_LTV[regime],
      nextChange: nextRegimeChange(now),
      earningsArmed: this.state.earningsArmed,
    };
  }

  private buildPosition(): Position {
    const regime = this.regimeNow().regime;
    const tier = this.tier();
    const inputs = Object.entries(this.state.collaterals)
      .filter(([, units]) => (units ?? 0) > 0)
      .map(([asset, units]) => ({
        asset: asset as AssetSymbol,
        units: units as number,
        priceUsd: this.priceOf(asset as AssetSymbol),
      }));
    const s = summarizePosition(inputs, this.state.debtUsd, regime, tier);
    const collaterals = inputs.map((c) => {
      const liqTh = liquidationThreshold(effectiveLtv(regime, c.asset, tier));
      return {
        asset: c.asset,
        units: c.units,
        priceUsd: c.priceUsd,
        valueUsd: c.units * c.priceUsd,
        // Per-asset trigger price assuming this asset alone absorbs the move.
        liquidationPriceUsd:
          this.state.debtUsd > 0 && s.collateralUsd > 0
            ? liquidationPrice(
                c.units,
                this.state.debtUsd * ((c.units * c.priceUsd) / s.collateralUsd),
                liqTh,
              )
            : 0,
      };
    });
    return {
      collaterals,
      collateralUsd: s.collateralUsd,
      debtUsd: this.state.debtUsd,
      effLtv: s.effLtv,
      liqTh: s.liqTh,
      maxBorrowUsd: s.maxBorrowUsd,
      hf: s.hf,
      rank: s.rank,
      rankName: s.rankName,
      liquidatable: s.liquidatable,
      netApr: this.state.debtUsd > 0 ? this.currentApr() : 0,
      payInKudan: this.state.payInKudan,
    };
  }

  private checkLiquidation(): void {
    const pos = this.buildPosition();
    if (!pos.liquidatable) return;
    const o = liquidate(pos.collateralUsd, pos.debtUsd);
    this.state.debtUsd = Math.max(0, pos.debtUsd - o.repaidUsd);
    // Seize collateral pro-rata by value.
    let remaining = o.seizedUsd;
    for (const c of pos.collaterals) {
      if (remaining <= 0) break;
      const share = Math.min(c.valueUsd, o.seizedUsd * (c.valueUsd / pos.collateralUsd));
      const units = share / c.priceUsd;
      this.state.collaterals[c.asset] = Math.max(0, (this.state.collaterals[c.asset] ?? 0) - units);
      remaining -= share;
    }
    const item = this.log(
      'liquidation',
      `HF < 1.00 — keeper repaid $${o.repaidUsd.toFixed(0)}, seized $${o.seizedUsd.toFixed(0)} (+8%)`,
    );
    this.persist();
    this.onLiquidation?.(item);
  }

  // ── Reads ────────────────────────────────────────────────────────────────

  async getMarkets(): Promise<MarketInfo[]> {
    const regime = this.regimeNow().regime;
    const tier = this.tier();
    return ALL_ASSETS.map((symbol) => {
      const ticker = (
        symbol.startsWith('x') ? symbol.slice(1) : symbol
      ) as UnderlyingSpec['ticker'];
      const price = this.prices[ticker];
      const util = this.utils[ticker];
      const supplyCapUsd = symbol.startsWith('x') ? 25_000_000 : 10_000_000;
      return {
        symbol,
        name: ASSET_NAMES[symbol],
        rail: symbol.startsWith('x') ? ('SOL' as const) : ('RH' as const),
        priceUsd: price,
        change24h: price / this.open24h[ticker] - 1,
        haircut: HAIRCUT[symbol],
        maxLtvNow: effectiveLtv(regime, symbol, tier),
        supplyCapUsd,
        suppliedUsd: supplyCapUsd * util * 0.9,
        utilization: util,
        borrowApr: borrowRate({ utilization: util, payInKudan: false, tier: 0 }).apr,
        sparkline: [...this.sparks[ticker]],
      };
    });
  }

  async getPosition(): Promise<Position> {
    this.accrueDebt();
    return this.buildPosition();
  }

  async getRegime(): Promise<RegimeInfo> {
    return this.regimeNow();
  }

  async getStake(): Promise<StakeInfo> {
    this.releaseCooldown();
    const tier = this.tier();
    return {
      balance: this.state.kudanBalance,
      staked: this.state.staked,
      tier,
      tierName: tier > 0 ? TIER_NAMES[tier - 1] : null,
      ltvBoost: TIER_LTV_BOOST[tier],
      rateDiscount: TIER_RATE_DISCOUNT[tier],
      cooldown: this.state.cooldown,
    };
  }

  async getActivity(): Promise<ActivityItem[]> {
    return [...this.state.activity];
  }

  /** Demo wallet balances (bridge + deposit sources). */
  getWalletBalances(): {
    sol: Partial<Record<XStockSymbol, number>>;
    rh: Partial<Record<AssetSymbol, number>>;
  } {
    return { sol: { ...this.state.solBalances }, rh: { ...this.state.rhBalances } };
  }

  /** Dev panel: arm/disarm the EARNINGS regime override. */
  setEarningsArmed(on: boolean): void {
    this.state.earningsArmed = on;
    this.persist();
  }

  /** Dev panel: wipe demo state. */
  reset(): void {
    this.state = defaultState();
    this.persist();
  }

  // ── Writes (fake latency + fake hashes) ──────────────────────────────────

  async deposit(asset: AssetSymbol, units: number): Promise<TxResult> {
    await sleep(TX_LATENCY_MS);
    const available = this.state.rhBalances[asset] ?? 0;
    if (units <= 0 || units > available) throw new Error('INSUFFICIENT_BALANCE');
    this.state.rhBalances[asset] = available - units;
    this.state.collaterals[asset] = (this.state.collaterals[asset] ?? 0) + units;
    const item = this.log('deposit', `Deposited ${units} ${asset}`);
    this.persist();
    return { hash: item.hash };
  }

  async withdraw(asset: AssetSymbol, units: number): Promise<TxResult> {
    await sleep(TX_LATENCY_MS);
    this.accrueDebt();
    const held = this.state.collaterals[asset] ?? 0;
    if (units <= 0 || units > held) throw new Error('INSUFFICIENT_COLLATERAL');
    this.state.collaterals[asset] = held - units;
    const after = this.buildPosition();
    if (after.debtUsd > after.maxBorrowUsd) {
      this.state.collaterals[asset] = held;
      this.persist();
      throw new Error('LTV_EXCEEDED');
    }
    this.state.rhBalances[asset] = (this.state.rhBalances[asset] ?? 0) + units;
    const item = this.log('withdraw', `Withdrew ${units} ${asset}`);
    this.persist();
    return { hash: item.hash };
  }

  async borrow(amountUsd: number): Promise<TxResult> {
    await sleep(TX_LATENCY_MS);
    this.accrueDebt();
    const pos = this.buildPosition();
    if (amountUsd <= 0) throw new Error('INVALID_AMOUNT');
    if (pos.debtUsd + amountUsd > pos.maxBorrowUsd) throw new Error('LTV_EXCEEDED');
    this.state.debtUsd += amountUsd;
    const item = this.log('borrow', `Borrowed ${amountUsd.toFixed(2)} USDG`);
    this.persist();
    return { hash: item.hash };
  }

  async repay(amountUsd: number): Promise<TxResult> {
    await sleep(TX_LATENCY_MS);
    this.accrueDebt();
    if (amountUsd <= 0) throw new Error('INVALID_AMOUNT');
    const amt = Math.min(amountUsd, this.state.debtUsd);
    this.state.debtUsd -= amt;
    const item = this.log('repay', `Repaid ${amt.toFixed(2)} USDG`);
    this.persist();
    return { hash: item.hash };
  }

  async quoteBridge(asset: AssetSymbol, amount: number): Promise<BridgeQuote> {
    const valueUsd = amount * this.priceOf(asset);
    const feeBefore = (valueUsd * BRIDGE_FEE_RATE) / KUDAN_PRICE_USD;
    const rebate = TIER_BRIDGE_REBATE[this.tier()];
    return {
      asset,
      amount,
      feeKudan: feeBefore * (1 - rebate),
      feeKudanBeforeRebate: feeBefore,
      etaSeconds: 45,
      destination: '0x9dANC0113C7Ea1B4b7C4a9e5F0D404b000000001',
    };
  }

  async bridge(
    asset: AssetSymbol,
    amount: number,
    onPhase?: (phase: BridgePhase) => void,
  ): Promise<TxResult> {
    const x = asset as XStockSymbol;
    const available = this.state.solBalances[x] ?? 0;
    if (amount <= 0 || amount > available) throw new Error('INSUFFICIENT_BALANCE');
    onPhase?.('locked');
    await sleep(1800);
    this.state.solBalances[x] = available - amount;
    onPhase?.('inflight');
    await sleep(2600);
    onPhase?.('minted');
    await sleep(900);
    this.state.rhBalances[x] = (this.state.rhBalances[x] ?? 0) + amount;
    const item = this.log('bridge', `Bridged ${amount} ${asset} from Solana via LayerZero`);
    this.persist();
    return { hash: item.hash };
  }

  async stake(amount: number): Promise<TxResult> {
    await sleep(TX_LATENCY_MS);
    if (amount <= 0 || amount > this.state.kudanBalance) throw new Error('INSUFFICIENT_BALANCE');
    this.state.kudanBalance -= amount;
    this.state.staked += amount;
    const item = this.log('stake', `Staked ${amount.toLocaleString()} $KUDAN`);
    this.persist();
    return { hash: item.hash };
  }

  async unstake(amount: number): Promise<TxResult> {
    await sleep(TX_LATENCY_MS);
    if (amount <= 0 || amount > this.state.staked) throw new Error('INSUFFICIENT_STAKE');
    if (this.state.cooldown) throw new Error('COOLDOWN_ACTIVE');
    this.state.staked -= amount;
    this.state.cooldown = { amount, unlocksAt: Date.now() + COOLDOWN_MS };
    const item = this.log('unstake', `Unstaking ${amount.toLocaleString()} $KUDAN — 7d cooldown`);
    this.persist();
    return { hash: item.hash };
  }

  async setPayInKudan(on: boolean): Promise<void> {
    this.accrueDebt();
    this.state.payInKudan = on;
    this.persist();
  }
}
