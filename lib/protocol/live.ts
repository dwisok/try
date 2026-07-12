import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  formatEther,
  http,
  parseEther,
  zeroAddress,
  type Abi,
  type Address,
  type Chain,
  type EIP1193Provider,
  type PublicClient,
  type WalletClient,
} from 'viem';
import { erc20Abi, oracleAbi, regimeAbi, stakingAbi, vaultAbi } from './abi';
import { readLiveEnv, type LiveEnv } from './env';
import {
  TIER_LTV_BOOST,
  TIER_NAMES,
  TIER_RATE_DISCOUNT,
  nextRegimeChange,
  type AssetSymbol,
  type Regime,
} from './riskEngine';
import type {
  ActivityItem,
  BridgePhase,
  BridgeQuote,
  KudanProtocol,
  MarketInfo,
  Position,
  RegimeInfo,
  StakeInfo,
  TxResult,
} from './types';

const REGIME_BY_INDEX: Regime[] = ['OPEN', 'AFTER_HOURS', 'WEEKEND', 'EARNINGS'];
const SPARK_TICKS = 100;
const KNOWN_SYMBOLS: ReadonlySet<string> = new Set([
  'xNVDA', 'xAAPL', 'xTSLA', 'xMSTR', 'NVDA', 'AAPL', 'TSLA', 'MSTR',
]);

/** Map contract revert names to the app's localized error codes. */
const ERROR_CODES: Record<string, string> = {
  ZeroAmount: 'INVALID_AMOUNT',
  LtvExceeded: 'LTV_EXCEEDED',
  InsufficientCollateral: 'INSUFFICIENT_COLLATERAL',
  InsufficientCash: 'INSUFFICIENT_CASH',
  SupplyCapExceeded: 'SUPPLY_CAP_EXCEEDED',
  DebtOutstanding: 'DEBT_OUTSTANDING',
  IsPaused: 'PAUSED',
  CooldownActive: 'COOLDOWN_ACTIVE',
  InsufficientStake: 'INSUFFICIENT_STAKE',
  StillLocked: 'STILL_LOCKED',
  ERC20InsufficientBalance: 'INSUFFICIENT_BALANCE',
  ERC20InsufficientAllowance: 'INSUFFICIENT_BALANCE',
};

function toNum(wei: bigint): number {
  return Number(formatEther(wei));
}

interface Wiring {
  staking: Address;
  regime: Address;
  oracle: Address;
  kudan: Address;
}

export interface LiveProtocolOptions {
  /** Injected for tests; browser default uses window.ethereum. */
  publicClient?: PublicClient;
  walletClient?: WalletClient;
  account?: Address;
}

/**
 * LiveProtocol — on-chain implementation against KudanVault on Robinhood
 * Chain. Multicall reads; writes follow simulate → write → wait. Contract
 * reverts are mapped to localized error codes (see lib/i18nApp.ts).
 */
export class LiveProtocol implements KudanProtocol {
  readonly mode = 'live' as const;

  private env: LiveEnv;
  private chain: Chain;
  private client: PublicClient;
  private walletClient: WalletClient | null;
  private account: Address | null;
  private wiring: Wiring | null = null;
  private sparks = new Map<string, number[]>();

  constructor(env: LiveEnv = readLiveEnv(), opts: LiveProtocolOptions = {}) {
    this.env = env;
    this.chain = defineChain({
      id: env.chainId ?? 31337,
      name: 'Robinhood Chain',
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: { default: { http: [env.rpcUrl ?? 'http://127.0.0.1:8545'] } },
      contracts: {
        // Canonical deterministic Multicall3 (same address on most EVMs;
        // etched by the anvil test harness when absent).
        multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' },
      },
    });
    this.client =
      opts.publicClient ??
      createPublicClient({ chain: this.chain, transport: http(env.rpcUrl ?? undefined) });
    this.walletClient = opts.walletClient ?? null;
    this.account = opts.account ?? null;
  }

  /** Wire the connected wallet (called by the app shell via wagmi). */
  setAccount(account: Address | null): void {
    this.account = account;
  }

  private vaultAddress(): Address {
    const a = this.env.vaultAddress;
    if (!a) throw new Error('LIVE_NOT_DEPLOYED');
    return a as Address;
  }

  private async getWiring(): Promise<Wiring> {
    if (this.wiring) return this.wiring;
    const vault = this.vaultAddress();
    const [staking, regime, oracle, kudan] = await this.client.multicall({
      allowFailure: false,
      contracts: [
        { address: vault, abi: vaultAbi, functionName: 'staking' },
        { address: vault, abi: vaultAbi, functionName: 'regime' },
        { address: vault, abi: vaultAbi, functionName: 'oracle' },
        { address: vault, abi: vaultAbi, functionName: 'kudan' },
      ],
    });
    this.wiring = { staking, regime, oracle, kudan };
    return this.wiring;
  }

  private async getWallet(): Promise<{ wallet: WalletClient; account: Address }> {
    if (!this.account) throw new Error('NOT_CONNECTED');
    if (this.walletClient) return { wallet: this.walletClient, account: this.account };
    const eth = (globalThis as { ethereum?: EIP1193Provider }).ethereum;
    if (!eth) throw new Error('NOT_CONNECTED');
    this.walletClient = createWalletClient({
      chain: this.chain,
      transport: custom(eth),
    });
    return { wallet: this.walletClient, account: this.account };
  }

  /** simulate → write → wait, with revert-name → error-code mapping. */
  private async write(
    address: Address,
    abi: Abi,
    functionName: string,
    args: readonly unknown[],
  ): Promise<TxResult> {
    const { wallet, account } = await this.getWallet();
    try {
      const { request } = await this.client.simulateContract({
        address,
        abi,
        functionName,
        args,
        account,
        chain: this.chain,
      });
      const hash = await wallet.writeContract(request);
      const receipt = await this.client.waitForTransactionReceipt({ hash });
      if (receipt.status !== 'success') throw new Error('TX_REVERTED');
      return { hash };
    } catch (e) {
      throw this.mapError(e);
    }
  }

  private mapError(e: unknown): Error {
    if (e instanceof Error && ERROR_CODES[e.message]) return e;
    if (e instanceof BaseError) {
      const revert = e.walk((err) => err instanceof ContractFunctionRevertedError);
      if (revert instanceof ContractFunctionRevertedError) {
        const name = revert.data?.errorName ?? revert.signature ?? '';
        return new Error(ERROR_CODES[name] ?? 'UNKNOWN');
      }
    }
    if (e instanceof Error && (e.message === 'NOT_CONNECTED' || e.message === 'LIVE_NOT_DEPLOYED')) {
      return e;
    }
    return new Error('UNKNOWN');
  }

  private async ensureAllowance(
    token: Address,
    owner: Address,
    spender: Address,
    amount: bigint,
  ): Promise<void> {
    const allowance = await this.client.readContract({
      address: token,
      abi: erc20Abi,
      functionName: 'allowance',
      args: [owner, spender],
    });
    if (allowance >= amount) return;
    await this.write(token, erc20Abi as unknown as Abi, 'approve', [spender, 2n ** 256n - 1n]);
  }

  // ── Reads ────────────────────────────────────────────────────────────

  async getMarkets(): Promise<MarketInfo[]> {
    const vault = this.vaultAddress();
    const { oracle } = await this.getWiring();
    const user = this.account ?? zeroAddress;

    const count = await this.client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'marketsLength',
    });
    const tokens = await this.client.multicall({
      allowFailure: false,
      contracts: Array.from({ length: Number(count) }, (_, i) => ({
        address: vault,
        abi: vaultAbi,
        functionName: 'marketList' as const,
        args: [BigInt(i)] as const,
      })),
    });

    const [utilBps] = await this.client.multicall({
      allowFailure: false,
      contracts: [{ address: vault, abi: vaultAbi, functionName: 'utilizationBps' }],
    });
    const rateBps = await this.client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'rateBps',
      args: [utilBps],
    });

    const perToken = await this.client.multicall({
      allowFailure: false,
      contracts: tokens.flatMap((token) => [
        { address: token, abi: erc20Abi, functionName: 'symbol' as const },
        { address: vault, abi: vaultAbi, functionName: 'markets' as const, args: [token] as const },
        { address: oracle, abi: oracleAbi, functionName: 'price' as const, args: [token] as const },
        {
          address: vault,
          abi: vaultAbi,
          functionName: 'effectiveLtvBps' as const,
          args: [user, token] as const,
        },
      ]),
    });

    const out: MarketInfo[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const symbol = perToken[i * 4] as string;
      if (!KNOWN_SYMBOLS.has(symbol)) continue;
      const [haircutBps, supplyCap, totalDeposited] = perToken[i * 4 + 1] as [
        number,
        bigint,
        bigint,
        boolean,
      ];
      const price = toNum(perToken[i * 4 + 2] as bigint);
      const ltvBps = Number(perToken[i * 4 + 3] as bigint);

      // Client-side tick buffer: on-chain state has no price history.
      const spark = this.sparks.get(symbol) ?? [];
      spark.push(price);
      if (spark.length > SPARK_TICKS) spark.shift();
      this.sparks.set(symbol, spark);

      out.push({
        symbol: symbol as AssetSymbol,
        name: symbol,
        rail: symbol.startsWith('x') ? 'SOL' : 'RH',
        priceUsd: price,
        change24h: spark.length > 1 ? price / spark[0] - 1 : 0,
        haircut: haircutBps / 10_000,
        maxLtvNow: ltvBps / 10_000,
        supplyCapUsd: toNum(supplyCap) * price,
        suppliedUsd: toNum(totalDeposited) * price,
        utilization: Number(utilBps) / 10_000,
        borrowApr: Number(rateBps) / 10_000,
        sparkline: [...spark],
      });
    }
    return out;
  }

  async getPosition(): Promise<Position> {
    const vault = this.vaultAddress();
    const { oracle } = await this.getWiring();
    const user = this.account;
    if (!user) return this.emptyPosition();

    const [tokens, debt, maxBorrow, hf, payInKudan, utilBps] = await this.client.multicall({
      allowFailure: false,
      contracts: [
        { address: vault, abi: vaultAbi, functionName: 'userMarkets', args: [user] },
        { address: vault, abi: vaultAbi, functionName: 'debtOf', args: [user] },
        { address: vault, abi: vaultAbi, functionName: 'maxBorrowOf', args: [user] },
        { address: vault, abi: vaultAbi, functionName: 'healthFactor', args: [user] },
        { address: vault, abi: vaultAbi, functionName: 'payInKudan', args: [user] },
        { address: vault, abi: vaultAbi, functionName: 'utilizationBps' },
      ],
    });

    const perToken = await this.client.multicall({
      allowFailure: false,
      contracts: (tokens as Address[]).flatMap((token) => [
        { address: token, abi: erc20Abi, functionName: 'symbol' as const },
        {
          address: vault,
          abi: vaultAbi,
          functionName: 'collateralOf' as const,
          args: [user, token] as const,
        },
        { address: oracle, abi: oracleAbi, functionName: 'price' as const, args: [token] as const },
        {
          address: vault,
          abi: vaultAbi,
          functionName: 'effectiveLtvBps' as const,
          args: [user, token] as const,
        },
      ]),
    });

    const debtUsd = toNum(debt as bigint);
    let collateralUsd = 0;
    let weightedLtv = 0;
    let weightedLiq = 0;
    const collaterals = [];
    for (let i = 0; i < (tokens as Address[]).length; i++) {
      const symbol = perToken[i * 4] as string;
      const units = toNum(perToken[i * 4 + 1] as bigint);
      const price = toNum(perToken[i * 4 + 2] as bigint);
      const ltv = Number(perToken[i * 4 + 3] as bigint) / 10_000;
      if (units === 0) continue;
      const valueUsd = units * price;
      const liqTh = ltv + 0.1;
      collateralUsd += valueUsd;
      weightedLtv += valueUsd * ltv;
      weightedLiq += valueUsd * liqTh;
      collaterals.push({ symbol, units, price, valueUsd, liqTh });
    }

    const rateBps = await this.client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'rateBps',
      args: [utilBps as bigint],
    });

    const hfNum = (hf as bigint) >= 2n ** 128n ? Infinity : toNum(hf as bigint);
    const rank = debtUsd > 0 ? (hfNum < 1 ? 0 : Math.min(9, Math.floor((hfNum - 1) / 0.25) + 1)) : 9;
    const DAN = ['SHODAN', 'NIDAN', 'SANDAN', 'YONDAN', 'GODAN', 'ROKUDAN', 'NANADAN', 'HACHIDAN', 'KUDAN'];

    return {
      collaterals: collaterals.map((c) => ({
        asset: c.symbol as AssetSymbol,
        units: c.units,
        priceUsd: c.price,
        valueUsd: c.valueUsd,
        liquidationPriceUsd:
          debtUsd > 0 && collateralUsd > 0
            ? (debtUsd * (c.valueUsd / collateralUsd)) / (c.units * c.liqTh)
            : 0,
      })),
      collateralUsd,
      debtUsd,
      effLtv: collateralUsd > 0 ? weightedLtv / collateralUsd : 0,
      liqTh: collateralUsd > 0 ? weightedLiq / collateralUsd : 0,
      maxBorrowUsd: toNum(maxBorrow as bigint),
      hf: hfNum,
      rank,
      rankName: rank === 0 ? 'SEISAN' : DAN[rank - 1],
      liquidatable: debtUsd > 0 && hfNum < 1,
      netApr: debtUsd > 0 ? Number(rateBps) / 10_000 : 0,
      payInKudan: payInKudan as boolean,
    };
  }

  private emptyPosition(): Position {
    return {
      collaterals: [],
      collateralUsd: 0,
      debtUsd: 0,
      effLtv: 0,
      liqTh: 0,
      maxBorrowUsd: 0,
      hf: Infinity,
      rank: 9,
      rankName: 'KUDAN',
      liquidatable: false,
      netApr: 0,
      payInKudan: false,
    };
  }

  async getRegime(): Promise<RegimeInfo> {
    const { regime } = await this.getWiring();
    const [idx, ltvBps] = await this.client.multicall({
      allowFailure: false,
      contracts: [
        { address: regime, abi: regimeAbi, functionName: 'currentRegime', args: [zeroAddress] },
        { address: regime, abi: regimeAbi, functionName: 'currentLtvBps', args: [zeroAddress] },
      ],
    });
    const r = REGIME_BY_INDEX[Number(idx)] ?? 'OPEN';
    return {
      regime: r,
      ltv: Number(ltvBps) / 10_000,
      // The on-chain schedule mirrors the NY calendar; the countdown is a
      // client-side convenience computed with the same rules.
      nextChange: nextRegimeChange(new Date()),
      earningsArmed: r === 'EARNINGS',
    };
  }

  async getStake(): Promise<StakeInfo> {
    const { staking, kudan } = await this.getWiring();
    const user = this.account;
    if (!user) {
      return {
        balance: 0,
        staked: 0,
        tier: 0,
        tierName: null,
        ltvBoost: 0,
        rateDiscount: 0,
        cooldown: null,
      };
    }
    const [staked, tier, balance, cooldown, totalShares, totalPooled] =
      await this.client.multicall({
        allowFailure: false,
        contracts: [
          { address: staking, abi: stakingAbi, functionName: 'stakedOf', args: [user] },
          { address: staking, abi: stakingAbi, functionName: 'tierOf', args: [user] },
          { address: kudan, abi: erc20Abi, functionName: 'balanceOf', args: [user] },
          { address: staking, abi: stakingAbi, functionName: 'cooldownOf', args: [user] },
          { address: staking, abi: stakingAbi, functionName: 'totalShares' },
          { address: staking, abi: stakingAbi, functionName: 'totalPooled' },
        ],
      });
    const [cdShares, cdUnlocks] = cooldown as [bigint, bigint];
    const tierNum = Number(tier);
    return {
      balance: toNum(balance as bigint),
      staked: toNum(staked as bigint),
      tier: tierNum,
      tierName: tierNum > 0 ? TIER_NAMES[tierNum - 1] : null,
      ltvBoost: TIER_LTV_BOOST[tierNum],
      rateDiscount: TIER_RATE_DISCOUNT[tierNum],
      cooldown:
        cdShares > 0n
          ? {
              amount:
                (totalShares as bigint) > 0n
                  ? toNum((cdShares * (totalPooled as bigint)) / (totalShares as bigint))
                  : 0,
              unlocksAt: Number(cdUnlocks) * 1000,
            }
          : null,
    };
  }

  async getActivity(): Promise<ActivityItem[]> {
    // On-chain history is available on the explorer; the in-app feed only
    // tracks the current session's transactions (pushed via toasts).
    return [];
  }

  // ── Writes (simulate → write → wait) ─────────────────────────────────

  private tokenAddresses = new Map<string, Address>();

  private async tokenBySymbol(symbol: AssetSymbol): Promise<Address> {
    const cached = this.tokenAddresses.get(symbol);
    if (cached) return cached;
    const vault = this.vaultAddress();
    const count = await this.client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'marketsLength',
    });
    const tokens = await this.client.multicall({
      allowFailure: false,
      contracts: Array.from({ length: Number(count) }, (_, i) => ({
        address: vault,
        abi: vaultAbi,
        functionName: 'marketList' as const,
        args: [BigInt(i)] as const,
      })),
    });
    const symbols = await this.client.multicall({
      allowFailure: false,
      contracts: tokens.map((token) => ({
        address: token,
        abi: erc20Abi,
        functionName: 'symbol' as const,
      })),
    });
    tokens.forEach((token, i) => this.tokenAddresses.set(symbols[i] as string, token));
    const found = this.tokenAddresses.get(symbol);
    if (!found) throw new Error('UNKNOWN');
    return found;
  }

  async deposit(asset: AssetSymbol, units: number): Promise<TxResult> {
    const vault = this.vaultAddress();
    const { account } = await this.getWallet();
    const token = await this.tokenBySymbol(asset);
    const amount = parseEther(units.toFixed(18));
    await this.ensureAllowance(token, account, vault, amount);
    return this.write(vault, vaultAbi as unknown as Abi, 'depositCollateral', [token, amount]);
  }

  async withdraw(asset: AssetSymbol, units: number): Promise<TxResult> {
    const vault = this.vaultAddress();
    const token = await this.tokenBySymbol(asset);
    return this.write(vault, vaultAbi as unknown as Abi, 'withdrawCollateral', [
      token,
      parseEther(units.toFixed(18)),
    ]);
  }

  async borrow(amountUsd: number): Promise<TxResult> {
    return this.write(this.vaultAddress(), vaultAbi as unknown as Abi, 'borrow', [
      parseEther(amountUsd.toFixed(18)),
    ]);
  }

  async repay(amountUsd: number): Promise<TxResult> {
    const vault = this.vaultAddress();
    const { account } = await this.getWallet();
    const usdg = this.env.usdgAddress as Address;
    const amount = parseEther(amountUsd.toFixed(18));
    await this.ensureAllowance(usdg, account, vault, amount);
    // payInKudan borrowers also settle interest in KUDAN.
    const payK = await this.client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'payInKudan',
      args: [account],
    });
    if (payK) {
      const { kudan } = await this.getWiring();
      await this.ensureAllowance(kudan, account, vault, 2n ** 255n);
    }
    return this.write(vault, vaultAbi as unknown as Abi, 'repay', [amount]);
  }

  async quoteBridge(_asset: AssetSymbol, _amount: number): Promise<BridgeQuote> {
    // The Solana → Robinhood Chain OFT pathway is operated outside the
    // web app (see contracts/README.md runbook).
    throw new Error('BRIDGE_UNSUPPORTED');
  }

  async bridge(
    _asset: AssetSymbol,
    _amount: number,
    _onPhase?: (phase: BridgePhase) => void,
  ): Promise<TxResult> {
    throw new Error('BRIDGE_UNSUPPORTED');
  }

  async stake(amount: number): Promise<TxResult> {
    const { staking, kudan } = await this.getWiring();
    const { account } = await this.getWallet();
    const wei = parseEther(amount.toFixed(18));
    await this.ensureAllowance(kudan, account, staking, wei);
    return this.write(staking, stakingAbi as unknown as Abi, 'stake', [wei]);
  }

  async unstake(amount: number): Promise<TxResult> {
    const { staking } = await this.getWiring();
    return this.write(staking, stakingAbi as unknown as Abi, 'unstake', [
      parseEther(amount.toFixed(18)),
    ]);
  }

  async setPayInKudan(on: boolean): Promise<void> {
    await this.write(this.vaultAddress(), vaultAbi as unknown as Abi, 'setPayInKudan', [on]);
  }
}
