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
import type { AssetSymbol } from './riskEngine';
import { readLiveEnv, type LiveEnv } from './env';

/**
 * LiveProtocol — on-chain implementation against KudanVault on Robinhood
 * Chain. Fully typed stub for Phase 2; wired with viem in Phase 4.
 *
 * Addresses/RPC come from env (see .env.example):
 *   NEXT_PUBLIC_VAULT_ADDRESS, NEXT_PUBLIC_USDG_ADDRESS,
 *   NEXT_PUBLIC_LZ_ENDPOINT, NEXT_PUBLIC_RH_CHAIN_RPC,
 *   NEXT_PUBLIC_RH_CHAIN_ID
 */
export class LiveProtocol implements KudanProtocol {
  readonly mode = 'live' as const;
  protected env: LiveEnv;

  constructor(env: LiveEnv = readLiveEnv()) {
    this.env = env;
  }

  async getMarkets(): Promise<MarketInfo[]> {
    // TODO(phase-4): multicall KudanVault.markets() + OracleRouter prices
    // + RegimeController.currentRegime() into MarketInfo[].
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async getPosition(): Promise<Position> {
    // TODO(phase-4): multicall vault.accountCollateral / accountDebt /
    // healthFactor for the connected wallet.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async getRegime(): Promise<RegimeInfo> {
    // TODO(phase-4): RegimeController.currentRegime() + nextChangeAt().
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async getStake(): Promise<StakeInfo> {
    // TODO(phase-4): KudanStaking.stakeOf/tierOf/cooldownOf + KudanToken
    // balanceOf via multicall.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async getActivity(): Promise<ActivityItem[]> {
    // TODO(phase-4): getLogs over vault events for the connected wallet.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async deposit(_asset: AssetSymbol, _units: number): Promise<TxResult> {
    // TODO(phase-4): ERC20 approve → vault.deposit, simulate→write→wait.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async withdraw(_asset: AssetSymbol, _units: number): Promise<TxResult> {
    // TODO(phase-4): vault.withdraw, simulate→write→wait.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async borrow(_amountUsd: number): Promise<TxResult> {
    // TODO(phase-4): vault.borrow, simulate→write→wait.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async repay(_amountUsd: number): Promise<TxResult> {
    // TODO(phase-4): USDG approve → vault.repay, simulate→write→wait.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async quoteBridge(_asset: AssetSymbol, _amount: number): Promise<BridgeQuote> {
    // TODO(phase-4): quote the LayerZero OFT send fee from the endpoint at
    // NEXT_PUBLIC_LZ_ENDPOINT.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async bridge(
    _asset: AssetSymbol,
    _amount: number,
    _onPhase?: (phase: BridgePhase) => void,
  ): Promise<TxResult> {
    // TODO(phase-4): OFT send on Solana side is out of scope for the web
    // app; surface the runbook (contracts/README.md) instead.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async stake(_amount: number): Promise<TxResult> {
    // TODO(phase-4): KudanToken approve → KudanStaking.stake.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async unstake(_amount: number): Promise<TxResult> {
    // TODO(phase-4): KudanStaking.beginUnstake (7d cooldown) / claim.
    throw new Error('LIVE_NOT_DEPLOYED');
  }

  async setPayInKudan(_on: boolean): Promise<void> {
    // TODO(phase-4): vault.setPayInKudan.
    throw new Error('LIVE_NOT_DEPLOYED');
  }
}
