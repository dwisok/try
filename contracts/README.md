# KUDAN 九段 — contracts

Foundry workspace for the KUDAN lending protocol on **Robinhood Chain**
(Arbitrum Orbit EVM). Solidity 0.8.24. The TypeScript risk engine at
`lib/protocol/riskEngine.ts` is the behavioral spec these contracts
implement.

## Contracts

| Contract | Role |
| --- | --- |
| `KudanToken` | ERC20 + Permit, fixed 1B supply to deployer, no mint. |
| `OracleRouter` | Chainlink primary + Pyth secondary per asset. Reverts on staleness (default heartbeat 3600s), primary/secondary deviation > 200 bps, or a Pyth confidence interval wider than the deviation threshold. Owner = 24h timelock. |
| `RegimeController` | Weekly schedule as **UTC offsets** (no on-chain DST math — the timelock re-points the offsets twice a year). Regime LTVs: OPEN 65% / AFTER_HOURS 55% / WEEKEND 45% / EARNINGS 40%. Per-asset earnings windows are armable and auto-expire. |
| `KudanStaking` | Shares-based staking with a 7-day unstake cooldown. Tiers 10K/100K/1M $KUDAN → LTV boost +0/+200/+500 bps, rate discount 0/75/150 bps. Doubles as the first-loss insurance pool: the vault can `slash()` pro-rata (cooldowns included); USDG fees stream via a per-share accumulator to active stakers. |
| `KudanVault` | Collateral markets (haircut bps + supply cap per token), ERC4626 USDG liquidity side (dead-shares inflation guard), kinked per-second interest (base 4.21%, kink at 80% utilization), `payInKudan` at 80% of the rate settled in $KUDAN at the Uniswap v3 30-min TWAP, permissionless liquidations (HF < 1, 50% close factor, 8% bonus, collateral paid directly to the liquidator — no in-contract swap), bad-debt write-off against the staking pool. Guardian pause covers deposits/borrows only. Immutable — no proxy; admin via `TimelockController` (24h). |
| `UniV3Twap` | 30-minute KUDAN/USDG TWAP adapter over a Uniswap v3 pool. |

### Interest & fee routing

- Pool U (default): compounding index at the full kinked rate; interest is
  split **50% suppliers / 25% buyback accumulator / 25% staking stream**
  (`harvestFees()` pushes the fee legs out of vault cash).
- Pool K (`payInKudan`): principal in USDG, simple per-second interest at
  **80%** of the rate; interest is settled in $KUDAN at the 30-min TWAP and
  routed entirely to the buyback accumulator (suppliers earn only from
  pool U — the discount is funded by the fee legs, not by supplier
  dilution).
- Switching pools requires zero outstanding debt.
- USDG is assumed to be an 18-decimals token; collateral tokens 18 decimals.

## Build & test

```bash
forge build
forge test              # 116 tests: unit, fuzz, invariant, lifecycle
forge coverage --report summary
slither .               # config in slither.config.json — 0 high/medium
```

Coverage (lines): KudanVault ≈ 91%, KudanStaking ≈ 99%, OracleRouter ≈ 91%,
RegimeController 100%.

## Deploy

```bash
# Production (see env list in script/Deploy.s.sol)
forge script script/Deploy.s.sol --rpc-url $RH_CHAIN_RPC --broadcast

# Testnet / local anvil: mock xStocks, mock feeds, seeded liquidity
anvil &
forge script script/DeployTestnet.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
```

Both scripts write `deployments/robinhood.json` and
`deployments/.env.local.frontend` (copy its lines into the repo-root
`.env.local` to enable the app's LIVE mode).

`Deploy.s.sol` deploys with the deployer as interim owner, wires everything
(staking↔vault, guardian), then calls `transferOwnership(timelock)` on all
Ownable2Step contracts. **Operational follow-up:** the proposer must
schedule + execute each `acceptOwnership()` through the timelock (24h
delay) to complete the handover, and later add markets / price feeds the
same way once the OFT-wrapped xStocks exist.

## Bridge: there is deliberately no bridge contract

KUDAN does **not** implement its own bridge. Collateral arrives as
LayerZero **OFT**-wrapped xStocks, which are plain ERC20s on Robinhood
Chain — the vault just whitelists them as markets. Robinhood Stock Tokens
are native and need no bridge at all.

### Solana-side OFT runbook (per xStock)

1. **Solana (source):** deploy the LayerZero **OFT Adapter** program
   locking the SPL xStock mint (xNVDA, xTSLA, …). The adapter escrows SPL
   tokens on send and releases on receive. Use the official LayerZero
   Solana OFT tooling; the xStock mint itself is unchanged.
2. **Robinhood Chain (destination):** deploy the corresponding **OFT**
   ERC20 (`decimals = 18`, shared decimals per LayerZero convention) wired
   to the Robinhood Chain LayerZero endpoint (`NEXT_PUBLIC_LZ_ENDPOINT`).
3. **Wire the pathway:** `setPeer` on both sides (Solana OFT store ↔ EVM
   OFT), configure the DVN set and executor, then set enforced options
   (min gas for `lzReceive`).
4. **Rate-limit** the pathway conservatively at launch (per-window send
   caps in both directions).
5. **Verify decimals + supply invariant:** locked SPL amount always equals
   EVM OFT `totalSupply()` for the pathway.
6. **List in KUDAN:** through the 24h timelock, call
   `OracleRouter.setFeed(oft, chainlinkFeed, pythId, heartbeat, 200)` then
   `KudanVault.addMarket(oft, haircutBps, supplyCap)` (e.g. xNVDA
   10000 bps, xTSLA 9000 bps, xMSTR 7500 bps).
7. The staked-$KUDAN insurance pool backstops bridge/messaging incidents:
   the vault's bad-debt path (`staking.slash`) is the on-chain hook.

## Security posture

- `nonReentrant` + checks-effects-interactions on every state-mutating
  entry point; `SafeERC20` everywhere.
- No upgradeable proxy. Parameter changes only through the 24h
  `TimelockController` owner.
- Guardian can pause **deposits and borrows only** — repay, withdraw and
  liquidations can never be paused.
- ERC4626 first-deposit inflation guard via dead shares (burned to
  `0xdead`); donation attacks bounded (see `test_InflationAttackBounded`).
- Staking slash leaves a dust floor so a 100% slash cannot brick the
  shares/pooled ratio.
- `slither .` — zero unaddressed high/medium findings (intentional
  patterns carry inline `slither-disable` triage with justification).
