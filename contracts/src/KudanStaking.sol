// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title KudanStaking — tier registry + first-loss insurance pool
/// @notice Stake $KUDAN for LTV/rate tiers. The pool doubles as protocol
/// insurance: the vault can slash it pro-rata to cover bad debt. USDG fees
/// stream in through a rewards-per-share accumulator.
/// @dev Shares model: slashing reduces `totalPooled` while shares stay
/// constant, so every staker (including cooldowns) takes the loss pro-rata.
contract KudanStaking is Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Cooldown {
        uint128 shares;
        uint64 unlocksAt;
    }

    uint256 public constant COOLDOWN = 7 days;
    uint256 public constant ACC_PRECISION = 1e18;
    /// @dev Dust left un-slashed while shares exist (prevents a bricked
    /// zero-pooled/nonzero-shares state after a 100% slash).
    uint256 public constant POOL_FLOOR = 1e3;

    uint256 public constant TIER1_THRESHOLD = 10_000e18;
    uint256 public constant TIER2_THRESHOLD = 100_000e18;
    uint256 public constant TIER3_THRESHOLD = 1_000_000e18;

    IERC20 public immutable kudan;
    IERC20 public immutable usdg;

    /// @notice Only address allowed to slash (the vault).
    address public vault;
    /// @notice Where slashed KUDAN is sent (buyback accumulator).
    address public slashReceiver;

    uint256 public totalShares;
    /// @notice KUDAN backing all shares (active + cooling down).
    uint256 public totalPooled;
    /// @notice Shares parked in cooldowns (slashable, but earn no fees).
    uint256 public totalCoolingShares;

    mapping(address => uint256) public sharesOf;
    mapping(address => Cooldown) public cooldownOf;

    /// @dev USDG fee accumulator (per active share).
    uint256 public accFeePerShare;
    mapping(address => uint256) public feeDebtOf;
    mapping(address => uint256) public pendingFeesOf;

    event Staked(address indexed user, uint256 amount, uint256 shares);
    event UnstakeStarted(address indexed user, uint256 shares, uint64 unlocksAt);
    event Claimed(address indexed user, uint256 amount);
    event Slashed(uint256 amount, address indexed receiver);
    event FeesNotified(uint256 amount);
    event FeesClaimed(address indexed user, uint256 amount);
    event VaultSet(address vault, address slashReceiver);

    error NotVault();
    error ZeroAmount();
    error InsufficientStake();
    error CooldownActive();
    error NothingToClaim();
    error StillLocked();

    constructor(address timelock, IERC20 kudan_, IERC20 usdg_) Ownable(timelock) {
        kudan = kudan_;
        usdg = usdg_;
    }

    function setVault(address vault_, address slashReceiver_) external onlyOwner {
        vault = vault_;
        slashReceiver = slashReceiver_;
        emit VaultSet(vault_, slashReceiver_);
    }

    // ── Staking ─────────────────────────────────────────────────────────

    function stake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        _harvest(msg.sender);
        uint256 shares = totalShares == 0 ? amount : amount * totalShares / totalPooled;
        totalShares += shares;
        totalPooled += amount;
        sharesOf[msg.sender] += shares;
        feeDebtOf[msg.sender] = sharesOf[msg.sender] * accFeePerShare / ACC_PRECISION;
        kudan.safeTransferFrom(msg.sender, address(this), amount);
        emit Staked(msg.sender, amount, shares);
    }

    /// @notice Begin unstaking `amount` KUDAN (at the current share rate).
    /// The stake stops counting for tiers immediately but remains slashable
    /// until claimed after the 7-day cooldown.
    function unstake(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (cooldownOf[msg.sender].shares != 0) revert CooldownActive();
        _harvest(msg.sender);
        uint256 shares = amount * totalShares / totalPooled;
        if (shares == 0) revert ZeroAmount();
        if (shares > sharesOf[msg.sender]) revert InsufficientStake();
        sharesOf[msg.sender] -= shares;
        feeDebtOf[msg.sender] = sharesOf[msg.sender] * accFeePerShare / ACC_PRECISION;
        cooldownOf[msg.sender] = Cooldown(uint128(shares), uint64(block.timestamp + COOLDOWN));
        totalCoolingShares += shares;
        emit UnstakeStarted(msg.sender, shares, uint64(block.timestamp + COOLDOWN));
    }

    /// @notice Claim a matured cooldown at the current share rate (so any
    /// slash during the cooldown still applies).
    function claim() external nonReentrant {
        Cooldown memory cd = cooldownOf[msg.sender];
        if (cd.shares == 0) revert NothingToClaim();
        if (block.timestamp < cd.unlocksAt) revert StillLocked();
        uint256 amount = uint256(cd.shares) * totalPooled / totalShares;
        totalShares -= cd.shares;
        totalCoolingShares -= cd.shares;
        totalPooled -= amount;
        delete cooldownOf[msg.sender];
        kudan.safeTransfer(msg.sender, amount);
        emit Claimed(msg.sender, amount);
    }

    // ── Views ───────────────────────────────────────────────────────────

    /// @notice Active staked KUDAN (excludes cooldowns).
    function stakedOf(address user) public view returns (uint256) {
        if (totalShares == 0) return 0;
        return sharesOf[user] * totalPooled / totalShares;
    }

    /// @notice 0 = no tier, 1..3 = SHODAN/GODAN/KUDAN.
    function tierOf(address user) public view returns (uint8) {
        uint256 staked = stakedOf(user);
        if (staked >= TIER3_THRESHOLD) return 3;
        if (staked >= TIER2_THRESHOLD) return 2;
        if (staked >= TIER1_THRESHOLD) return 1;
        return 0;
    }

    /// @notice LTV boost in bps: +0 / +0 / +200 / +500.
    function ltvBoostOf(address user) external view returns (uint16) {
        uint8 tier = tierOf(user);
        if (tier == 3) return 500;
        if (tier == 2) return 200;
        return 0;
    }

    /// @notice Borrow-rate discount in bps: 0 / 0 / 75 / 150.
    function rateDiscountOf(address user) external view returns (uint16) {
        uint8 tier = tierOf(user);
        if (tier == 3) return 150;
        if (tier == 2) return 75;
        return 0;
    }

    /// @notice Claimable USDG fees for `user`.
    function pendingFees(address user) external view returns (uint256) {
        return pendingFeesOf[user] + sharesOf[user] * accFeePerShare / ACC_PRECISION - feeDebtOf[user];
    }

    // ── Insurance pool ──────────────────────────────────────────────────

    /// @notice Vault-callable: slash up to `amount` KUDAN pro-rata across
    /// all stakers to cover bad debt. Returns the amount actually slashed.
    /// @dev A dust floor stays behind whenever shares exist so the
    /// shares/pooled ratio can never divide by zero after a full slash.
    function slash(uint256 amount) external nonReentrant returns (uint256) {
        if (msg.sender != vault) revert NotVault();
        if (amount == 0) revert ZeroAmount();
        uint256 available = totalPooled;
        if (totalShares > 0 && available > POOL_FLOOR) available -= POOL_FLOOR;
        else if (totalShares > 0) available = 0;
        uint256 slashed = amount > available ? available : amount;
        if (slashed == 0) return 0;
        totalPooled -= slashed;
        kudan.safeTransfer(slashReceiver, slashed);
        emit Slashed(slashed, slashReceiver);
        return slashed;
    }

    /// @notice Vault-callable: stream USDG fees to active stakers.
    /// @return accepted USDG actually pulled and distributed. Zero when
    /// there are no active shares — the caller must NOT treat the fee as
    /// paid in that case (see KudanVault.harvestFees).
    function notifyFee(uint256 amount) external nonReentrant returns (uint256 accepted) {
        if (msg.sender != vault) revert NotVault();
        uint256 activeShares = totalShares - totalCoolingShares;
        if (amount == 0 || activeShares == 0) return 0;
        usdg.safeTransferFrom(msg.sender, address(this), amount);
        accFeePerShare += amount * ACC_PRECISION / activeShares;
        emit FeesNotified(amount);
        return amount;
    }

    function claimFees() external nonReentrant {
        _harvest(msg.sender);
        uint256 amount = pendingFeesOf[msg.sender];
        if (amount == 0) revert NothingToClaim();
        pendingFeesOf[msg.sender] = 0;
        usdg.safeTransfer(msg.sender, amount);
        emit FeesClaimed(msg.sender, amount);
    }

    function _harvest(address user) private {
        uint256 accrued = sharesOf[user] * accFeePerShare / ACC_PRECISION - feeDebtOf[user];
        if (accrued > 0) pendingFeesOf[user] += accrued;
        feeDebtOf[user] = sharesOf[user] * accFeePerShare / ACC_PRECISION;
    }
}
