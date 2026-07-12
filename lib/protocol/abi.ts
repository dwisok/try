/** Minimal hand-written ABIs for the KUDAN contracts (viem `as const`). */

export const erc20Abi = [
  { type: 'function', name: 'symbol', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'a', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ name: 'o', type: 'address' }, { name: 's', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ name: 's', type: 'address' }, { name: 'v', type: 'uint256' }], outputs: [{ type: 'bool' }] },
] as const;

export const vaultAbi = [
  // reads
  { type: 'function', name: 'marketsLength', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'marketList', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'address' }] },
  {
    type: 'function', name: 'markets', stateMutability: 'view', inputs: [{ name: 'token', type: 'address' }],
    outputs: [
      { name: 'haircutBps', type: 'uint16' },
      { name: 'supplyCap', type: 'uint128' },
      { name: 'totalDeposited', type: 'uint128' },
      { name: 'listed', type: 'bool' },
    ],
  },
  { type: 'function', name: 'collateralOf', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'userMarkets', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'address[]' }] },
  { type: 'function', name: 'debtOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'maxBorrowOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'healthFactor', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'effectiveLtvBps', stateMutability: 'view', inputs: [{ type: 'address' }, { type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'utilizationBps', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'rateBps', stateMutability: 'pure', inputs: [{ type: 'uint256' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'payInKudan', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'staking', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'regime', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'oracle', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'kudan', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  // writes
  { type: 'function', name: 'depositCollateral', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'withdrawCollateral', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'borrow', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'repay', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'setPayInKudan', stateMutability: 'nonpayable', inputs: [{ type: 'bool' }], outputs: [] },
  // errors (for revert decoding)
  { type: 'error', name: 'MarketNotListed', inputs: [{ type: 'address' }] },
  { type: 'error', name: 'SupplyCapExceeded', inputs: [{ type: 'address' }] },
  { type: 'error', name: 'ZeroAmount', inputs: [] },
  { type: 'error', name: 'LtvExceeded', inputs: [] },
  { type: 'error', name: 'InsufficientCollateral', inputs: [] },
  { type: 'error', name: 'InsufficientCash', inputs: [] },
  { type: 'error', name: 'NotLiquidatable', inputs: [] },
  { type: 'error', name: 'RepayTooLarge', inputs: [] },
  { type: 'error', name: 'DebtOutstanding', inputs: [] },
  { type: 'error', name: 'IsPaused', inputs: [] },
] as const;

export const stakingAbi = [
  { type: 'function', name: 'stakedOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'tierOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'ltvBoostOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint16' }] },
  { type: 'function', name: 'rateDiscountOf', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint16' }] },
  {
    type: 'function', name: 'cooldownOf', stateMutability: 'view', inputs: [{ type: 'address' }],
    outputs: [
      { name: 'shares', type: 'uint128' },
      { name: 'unlocksAt', type: 'uint64' },
    ],
  },
  { type: 'function', name: 'totalShares', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'totalPooled', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'stake', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'unstake', stateMutability: 'nonpayable', inputs: [{ type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'claim', stateMutability: 'nonpayable', inputs: [], outputs: [] },
  { type: 'error', name: 'ZeroAmount', inputs: [] },
  { type: 'error', name: 'InsufficientStake', inputs: [] },
  { type: 'error', name: 'CooldownActive', inputs: [] },
  { type: 'error', name: 'StillLocked', inputs: [] },
] as const;

export const regimeAbi = [
  { type: 'function', name: 'currentRegime', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint8' }] },
  { type: 'function', name: 'currentLtvBps', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint16' }] },
  { type: 'function', name: 'openOffsetSec', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint32' }] },
  { type: 'function', name: 'closeOffsetSec', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint32' }] },
] as const;

export const oracleAbi = [
  { type: 'function', name: 'price', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
] as const;
