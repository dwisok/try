// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {OracleRouter} from "./OracleRouter.sol";
import {RegimeController} from "./RegimeController.sol";
import {KudanStaking} from "./KudanStaking.sol";
import {ITwapSource} from "./interfaces/ITwapSource.sol";

/// @title KudanVault — market-hours lending on Robinhood Chain
/// @notice Collateral side: whitelisted tokenized stocks (LayerZero
/// OFT-wrapped xStocks or native Robinhood Stock Tokens) with per-asset
/// haircuts and supply caps. Liquidity side: ERC4626 over USDG — LPs
/// supply, earn 50% of borrower interest. Effective LTV = regime schedule
/// × asset haircut + staking boost, capped at 80%; liquidation threshold
/// is +10 pts above. Permissionless liquidations at HF < 1 with an 8%
/// bonus and 50% close factor; residual bad debt slashes the staking pool.
///
/// Interest accrues per second on a kinked utilization curve. Borrowers
/// flagged `payInKudan` accrue at 80% of the rate and settle the interest
/// portion in $KUDAN at the Uniswap v3 30-min TWAP; that KUDAN flows to
/// the buyback accumulator. USDG interest splits 50% suppliers / 25%
/// buyback / 25% staking stream.
///
/// No upgradeable proxy: the contract is immutable and administered by a
/// 24h TimelockController (owner). A guardian may pause deposits and
/// borrows only — repay and withdraw can never be paused.
contract KudanVault is ERC4626, Ownable2Step, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using Math for uint256;

    // ── Constants (bps unless noted) ────────────────────────────────────

    uint256 public constant MAX_LTV_BPS = 8000;
    uint256 public constant LIQ_BUFFER_BPS = 1000;
    uint256 public constant LIQ_BONUS_BPS = 800;
    uint256 public constant CLOSE_FACTOR_BPS = 5000;

    uint256 public constant BASE_RATE_BPS = 421;
    uint256 public constant KINK_BPS = 8000;
    uint256 public constant SLOPE1_BPS = 400;
    uint256 public constant SLOPE2_BPS = 6000;
    uint256 public constant KUDAN_RATE_MULTIPLIER_BPS = 8000;

    uint256 public constant FEE_SUPPLIER_BPS = 5000;
    uint256 public constant FEE_BUYBACK_BPS = 2500;
    uint256 public constant FEE_STAKING_BPS = 2500;

    uint256 public constant SECONDS_PER_YEAR = 365 days;
    uint256 public constant WAD = 1e18;
    uint256 public constant DEAD_SHARES = 1e3;
    address public constant DEAD_ADDRESS = address(0xdead);
    /// @dev Residual collateral value (USD, 1e18) below which an insolvent
    /// position is treated as fully drained for bad-debt socialization.
    uint256 public constant BAD_DEBT_DUST = 1e18;

    // ── Wiring ──────────────────────────────────────────────────────────

    IERC20 public immutable usdg;
    IERC20 public immutable kudan;
    OracleRouter public immutable oracle;
    RegimeController public immutable regime;
    KudanStaking public immutable staking;
    ITwapSource public immutable twap;
    address public immutable buybackAccumulator;

    address public guardian;
    bool public paused;

    // ── Collateral markets ──────────────────────────────────────────────

    struct Market {
        uint16 haircutBps;
        uint128 supplyCap; // token units
        uint128 totalDeposited; // token units
        bool listed;
    }

    address[] public marketList;
    mapping(address token => Market) public markets;
    mapping(address user => mapping(address token => uint256)) public collateralOf;
    mapping(address user => address[]) private _userMarkets;
    mapping(address user => mapping(address token => bool)) private _hasMarket;

    // ── Debt: pool U (USDG interest) + pool K ($KUDAN interest) ────────

    uint256 public borrowIndexU = WAD;
    uint256 public totalBorrowSharesU;
    mapping(address => uint256) public borrowSharesU;

    /// @dev Pool K: simple per-second interest on principal at 80% rate.
    uint256 public interestIndexK; // accumulated rate·dt, 1e18
    uint256 public totalPrincipalK;
    mapping(address => uint256) public principalK;
    mapping(address => uint256) public interestOwedK;
    mapping(address => uint256) public userIndexK;

    mapping(address => bool) public payInKudan;

    uint64 public lastAccrual;
    uint256 public feesOwedBuyback; // USDG
    uint256 public feesOwedStaking; // USDG

    // ── Events / errors ─────────────────────────────────────────────────

    event MarketAdded(address indexed token, uint16 haircutBps, uint128 supplyCap);
    event MarketParamsSet(address indexed token, uint16 haircutBps, uint128 supplyCap);
    event CollateralDeposited(address indexed user, address indexed token, uint256 amount);
    event CollateralWithdrawn(address indexed user, address indexed token, uint256 amount);
    event Borrowed(address indexed user, uint256 amount, bool payInKudan);
    event Repaid(address indexed user, uint256 usdgAmount, uint256 kudanInterest);
    event PayInKudanSet(address indexed user, bool on);
    event Liquidated(
        address indexed user, address indexed liquidator, address indexed token, uint256 repaid, uint256 seized
    );
    event BadDebt(address indexed user, uint256 amount, uint256 kudanSlashed);
    event FeesHarvested(uint256 buyback, uint256 stakingStream);
    event PausedSet(bool paused);
    event GuardianSet(address guardian);

    error MarketNotListed(address token);
    error MarketAlreadyListed(address token);
    error SupplyCapExceeded(address token);
    error ZeroAmount();
    error LtvExceeded();
    error InsufficientCollateral();
    error InsufficientCash();
    error NotLiquidatable();
    error RepayTooLarge();
    error DebtOutstanding();
    error IsPaused();
    error NotGuardian();
    error SeedTooSmall();
    error BadDecimals();
    error BadTwap();

    modifier whenNotPaused() {
        if (paused) revert IsPaused();
        _;
    }

    constructor(
        address timelock,
        IERC20 usdg_,
        IERC20 kudan_,
        OracleRouter oracle_,
        RegimeController regime_,
        KudanStaking staking_,
        ITwapSource twap_,
        address buybackAccumulator_
    ) ERC4626(usdg_) ERC20("Kudan USDG Vault", "kUSDG") Ownable(timelock) {
        // Collateral is valued in 1e18 USD and compared directly against
        // USDG-denominated debt with no decimal normalization — a non-18
        // USDG would break HF/LTV by orders of magnitude.
        if (IERC20Metadata(address(usdg_)).decimals() != 18) revert BadDecimals();
        usdg = usdg_;
        kudan = kudan_;
        oracle = oracle_;
        regime = regime_;
        staking = staking_;
        twap = twap_;
        buybackAccumulator = buybackAccumulator_;
        lastAccrual = uint64(block.timestamp);
    }

    // ── Admin (timelocked via owner) ────────────────────────────────────

    function addMarket(address token, uint16 haircutBps, uint128 supplyCap) external onlyOwner {
        if (markets[token].listed) revert MarketAlreadyListed(token);
        if (token == address(0) || haircutBps == 0 || haircutBps > 10_000) revert ZeroAmount();
        markets[token] = Market(haircutBps, supplyCap, 0, true);
        marketList.push(token);
        emit MarketAdded(token, haircutBps, supplyCap);
    }

    function setMarketParams(address token, uint16 haircutBps, uint128 supplyCap) external onlyOwner {
        if (!markets[token].listed) revert MarketNotListed(token);
        if (haircutBps == 0 || haircutBps > 10_000) revert ZeroAmount();
        markets[token].haircutBps = haircutBps;
        markets[token].supplyCap = supplyCap;
        emit MarketParamsSet(token, haircutBps, supplyCap);
    }

    function setGuardian(address guardian_) external onlyOwner {
        guardian = guardian_;
        emit GuardianSet(guardian_);
    }

    /// @notice Guardian pause — gates deposits and borrows ONLY.
    function setPaused(bool paused_) external {
        if (msg.sender != guardian && msg.sender != owner()) revert NotGuardian();
        paused = paused_;
        emit PausedSet(paused_);
    }

    // ── Interest accrual ────────────────────────────────────────────────

    /// @notice Borrow APR in bps at utilization `uBps`.
    function rateBps(uint256 uBps) public pure returns (uint256) {
        if (uBps <= KINK_BPS) {
            return BASE_RATE_BPS + uBps * SLOPE1_BPS / KINK_BPS;
        }
        return BASE_RATE_BPS + SLOPE1_BPS + (uBps - KINK_BPS) * SLOPE2_BPS / (10_000 - KINK_BPS);
    }

    function utilizationBps() public view returns (uint256) {
        uint256 debt = _storedDebtU() + totalPrincipalK;
        uint256 cash = usdg.balanceOf(address(this));
        if (debt == 0) return 0;
        return debt * 10_000 / (cash + debt);
    }

    function _storedDebtU() private view returns (uint256) {
        return totalBorrowSharesU * borrowIndexU / WAD;
    }

    /// @dev Pool-U index projected to now (pending accrual included).
    function _indexUNow() private view returns (uint256) {
        uint256 dt = block.timestamp - lastAccrual;
        // Same-second short-circuit only; any dt > 0 takes the slow path.
        // slither-disable-next-line incorrect-equality
        if (dt == 0) return borrowIndexU;
        uint256 r = rateBps(utilizationBps());
        return borrowIndexU + borrowIndexU * r * dt / (10_000 * SECONDS_PER_YEAR);
    }

    /// @dev Pool-K index projected to now.
    function _indexKNow() private view returns (uint256) {
        uint256 dt = block.timestamp - lastAccrual;
        // slither-disable-next-line incorrect-equality
        if (dt == 0) return interestIndexK;
        uint256 r = rateBps(utilizationBps());
        return interestIndexK + r * KUDAN_RATE_MULTIPLIER_BPS * dt * WAD / (10_000 * 10_000 * SECONDS_PER_YEAR);
    }

    /// @notice Pool-U debt including pending (unaccrued) interest.
    function totalDebtU() public view returns (uint256) {
        return totalBorrowSharesU * _indexUNow() / WAD;
    }

    function accrue() public {
        uint256 dt = block.timestamp - lastAccrual;
        // slither-disable-next-line incorrect-equality
        if (dt == 0) return;

        uint256 r = rateBps(utilizationBps());
        // Pool U: compounding index; 50% of the interest is protocol fees.
        uint256 debtU = _storedDebtU();
        if (debtU > 0) {
            // Sequential bps roundings lose at most dust (intentional).
            // slither-disable-next-line divide-before-multiply
            uint256 interest = debtU * r * dt / (10_000 * SECONDS_PER_YEAR);
            borrowIndexU += borrowIndexU * r * dt / (10_000 * SECONDS_PER_YEAR);
            feesOwedBuyback += interest * FEE_BUYBACK_BPS / 10_000;
            feesOwedStaking += interest * FEE_STAKING_BPS / 10_000;
        }
        // Pool K: simple interest index at 80% of the rate.
        interestIndexK += r * KUDAN_RATE_MULTIPLIER_BPS * dt * WAD / (10_000 * 10_000 * SECONDS_PER_YEAR);
        lastAccrual = uint64(block.timestamp);
    }

    function _syncK(address user) private {
        uint256 p = principalK[user];
        uint256 idx = interestIndexK;
        if (p > 0) {
            interestOwedK[user] += p * (idx - userIndexK[user]) / WAD;
        }
        userIndexK[user] = idx;
    }

    // ── ERC4626 liquidity side ──────────────────────────────────────────

    /// @dev Assets under management: cash + lent-out USDG (pool-U debt at
    /// full value, pool-K principal only — pool-K interest arrives as
    /// KUDAN and never accrues to suppliers) minus protocol fees owed.
    function totalAssets() public view override returns (uint256) {
        // Stored (last-accrued) values: every supplier entry/exit calls
        // accrue() first, so the rate is fresh where it matters and the
        // pending-interest fee split is never bypassed.
        uint256 gross = usdg.balanceOf(address(this)) + _storedDebtU() + totalPrincipalK;
        uint256 fees = feesOwedBuyback + feesOwedStaking;
        return gross > fees ? gross - fees : 0;
    }

    function _availableCash() private view returns (uint256) {
        uint256 bal = usdg.balanceOf(address(this));
        uint256 fees = feesOwedBuyback + feesOwedStaking;
        return bal > fees ? bal - fees : 0;
    }

    function maxWithdraw(address owner_) public view override returns (uint256) {
        return Math.min(super.maxWithdraw(owner_), _availableCash());
    }

    function maxRedeem(address owner_) public view override returns (uint256) {
        return Math.min(super.maxRedeem(owner_), convertToShares(_availableCash()));
    }

    function deposit(uint256 assets, address receiver) public override whenNotPaused returns (uint256) {
        accrue();
        return super.deposit(assets, receiver);
    }

    function mint(uint256 shares, address receiver) public override whenNotPaused returns (uint256) {
        accrue();
        return super.mint(shares, receiver);
    }

    function withdraw(uint256 assets, address receiver, address owner_) public override returns (uint256) {
        accrue();
        return super.withdraw(assets, receiver, owner_);
    }

    function redeem(uint256 shares, address receiver, address owner_) public override returns (uint256) {
        accrue();
        return super.redeem(shares, receiver, owner_);
    }

    /// @dev Inflation-attack guard: the first deposit burns fixed dead
    /// shares to DEAD_ADDRESS.
    function _deposit(address caller, address receiver, uint256 assets, uint256 shares) internal override {
        // Exact zero is the definition of "first deposit" here.
        // slither-disable-next-line incorrect-equality
        bool first = totalSupply() == 0;
        if (first && shares <= DEAD_SHARES) revert SeedTooSmall();
        super._deposit(caller, receiver, assets, shares);
        if (first) _transfer(receiver, DEAD_ADDRESS, DEAD_SHARES);
    }

    // ── Collateral ──────────────────────────────────────────────────────

    function depositCollateral(address token, uint256 amount) external nonReentrant whenNotPaused {
        Market storage m = markets[token];
        if (!m.listed) revert MarketNotListed(token);
        if (amount == 0) revert ZeroAmount();
        if (m.totalDeposited + amount > m.supplyCap) revert SupplyCapExceeded(token);
        accrue();
        m.totalDeposited += uint128(amount);
        collateralOf[msg.sender][token] += amount;
        if (!_hasMarket[msg.sender][token]) {
            _hasMarket[msg.sender][token] = true;
            _userMarkets[msg.sender].push(token);
        }
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        emit CollateralDeposited(msg.sender, token, amount);
    }

    /// @notice Withdraw collateral; never pausable. The remaining position
    /// must stay within its effective max LTV (stricter than HF ≥ 1).
    function withdrawCollateral(address token, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        uint256 held = collateralOf[msg.sender][token];
        if (amount > held) revert InsufficientCollateral();
        accrue();
        collateralOf[msg.sender][token] = held - amount;
        markets[token].totalDeposited -= uint128(amount);
        _syncK(msg.sender);
        if (debtOf(msg.sender) > maxBorrowOf(msg.sender)) revert LtvExceeded();
        IERC20(token).safeTransfer(msg.sender, amount);
        emit CollateralWithdrawn(msg.sender, token, amount);
    }

    // ── Borrow / repay ──────────────────────────────────────────────────

    /// @notice Choose interest denomination. Only with zero debt.
    function setPayInKudan(bool on) external {
        accrue();
        _syncK(msg.sender);
        if (debtOf(msg.sender) != 0) revert DebtOutstanding();
        payInKudan[msg.sender] = on;
        emit PayInKudanSet(msg.sender, on);
    }

    function borrow(uint256 amount) external nonReentrant whenNotPaused {
        if (amount == 0) revert ZeroAmount();
        accrue();
        _syncK(msg.sender);
        if (usdg.balanceOf(address(this)) < amount) revert InsufficientCash();
        if (payInKudan[msg.sender]) {
            principalK[msg.sender] += amount;
            totalPrincipalK += amount;
        } else {
            uint256 shares = amount * WAD / borrowIndexU;
            if (shares == 0) revert ZeroAmount();
            borrowSharesU[msg.sender] += shares;
            totalBorrowSharesU += shares;
        }
        if (debtOf(msg.sender) > maxBorrowOf(msg.sender)) revert LtvExceeded();
        usdg.safeTransfer(msg.sender, amount);
        emit Borrowed(msg.sender, amount, payInKudan[msg.sender]);
    }

    /// @notice Repay up to `usdgAmount` of debt. For pay-in-KUDAN
    /// borrowers the full outstanding interest is settled first, in $KUDAN
    /// at the 30-min TWAP; `usdgAmount` then applies to principal.
    function repay(uint256 usdgAmount) external nonReentrant {
        accrue();
        _syncK(msg.sender);
        uint256 kudanPaid = 0;
        uint256 usdgPaid = 0;

        if (payInKudan[msg.sender]) {
            uint256 interest = interestOwedK[msg.sender];
            if (interest > 0) {
                uint256 px = twap.kudanPriceUsdg();
                if (px == 0) revert BadTwap();
                kudanPaid = interest * WAD / px;
                interestOwedK[msg.sender] = 0;
                kudan.safeTransferFrom(msg.sender, buybackAccumulator, kudanPaid);
            }
            uint256 p = principalK[msg.sender];
            usdgPaid = usdgAmount > p ? p : usdgAmount;
            if (usdgPaid > 0) {
                principalK[msg.sender] = p - usdgPaid;
                totalPrincipalK -= usdgPaid;
                usdg.safeTransferFrom(msg.sender, address(this), usdgPaid);
            }
        } else {
            uint256 debt = borrowSharesU[msg.sender] * borrowIndexU / WAD;
            usdgPaid = usdgAmount > debt ? debt : usdgAmount;
            if (usdgPaid == 0) revert ZeroAmount();
            uint256 shares = usdgPaid * WAD / borrowIndexU;
            uint256 held = borrowSharesU[msg.sender];
            borrowSharesU[msg.sender] = shares > held ? 0 : held - shares;
            totalBorrowSharesU -= shares > held ? held : shares;
            usdg.safeTransferFrom(msg.sender, address(this), usdgPaid);
        }
        emit Repaid(msg.sender, usdgPaid, kudanPaid);
    }

    /// @notice Push accrued protocol fees out of the vault cash when
    /// available: 25% share to the buyback accumulator, 25% share to the
    /// staking USDG stream. Permissionless.
    function harvestFees() external nonReentrant {
        accrue();
        uint256 cash = usdg.balanceOf(address(this));
        uint256 buyback = Math.min(feesOwedBuyback, cash);
        if (buyback > 0) {
            feesOwedBuyback -= buyback;
            cash -= buyback;
            usdg.safeTransfer(buybackAccumulator, buyback);
        }
        // Only stream the staking cut when there are active stakers to
        // receive it — otherwise it would leak into LP share price. The
        // acceptance is decided from views up front so the ledger debit
        // (effect) precedes the notifyFee interaction (CEI).
        uint256 stream = Math.min(feesOwedStaking, cash);
        uint256 activeShares = staking.totalShares() - staking.totalCoolingShares();
        uint256 streamed = activeShares > 0 ? stream : 0;
        if (streamed > 0) {
            feesOwedStaking -= streamed;
            usdg.forceApprove(address(staking), streamed);
            // Return value ignored: with activeShares > 0 checked above,
            // notifyFee accepts exactly `streamed`.
            // slither-disable-next-line unused-return
            staking.notifyFee(streamed);
        }
        if (buyback > 0 || streamed > 0) emit FeesHarvested(buyback, streamed);
    }

    // ── Position views ──────────────────────────────────────────────────

    function marketsLength() external view returns (uint256) {
        return marketList.length;
    }

    function userMarkets(address user) external view returns (address[] memory) {
        return _userMarkets[user];
    }

    /// @notice Total USDG-denominated debt (both pools, interest included,
    /// pending accrual projected to now).
    function debtOf(address user) public view returns (uint256) {
        uint256 debtU = borrowSharesU[user] * _indexUNow() / WAD;
        uint256 p = principalK[user];
        uint256 pendingK = interestOwedK[user] + p * (_indexKNow() - userIndexK[user]) / WAD;
        return debtU + p + pendingK;
    }

    /// @notice Effective max LTV (bps) for `user` on `token` right now:
    /// regime schedule × haircut + staking boost, capped at 80%.
    function effectiveLtvBps(address user, address token) public view returns (uint256) {
        uint256 ltv = uint256(regime.currentLtvBps(token)) * markets[token].haircutBps / 10_000
            + staking.ltvBoostOf(user);
        return ltv > MAX_LTV_BPS ? MAX_LTV_BPS : ltv;
    }

    /// @notice Max borrowable USDG against current collateral.
    function maxBorrowOf(address user) public view returns (uint256 total) {
        address[] memory tokens = _userMarkets[user];
        for (uint256 i = 0; i < tokens.length; i++) {
            uint256 units = collateralOf[user][tokens[i]];
            if (units == 0) continue;
            // slither-disable-next-line divide-before-multiply
            uint256 value = units * oracle.price(tokens[i]) / WAD;
            total += value * effectiveLtvBps(user, tokens[i]) / 10_000;
        }
    }

    /// @notice Liquidation-threshold-weighted collateral value (USDG).
    function liqWeightedCollateral(address user) public view returns (uint256 total) {
        address[] memory tokens = _userMarkets[user];
        for (uint256 i = 0; i < tokens.length; i++) {
            uint256 units = collateralOf[user][tokens[i]];
            if (units == 0) continue;
            // slither-disable-next-line divide-before-multiply
            uint256 value = units * oracle.price(tokens[i]) / WAD;
            total += value * (effectiveLtvBps(user, tokens[i]) + LIQ_BUFFER_BPS) / 10_000;
        }
    }

    /// @notice Health factor, 1e18 fixed point. type(uint256).max if no debt.
    function healthFactor(address user) public view returns (uint256) {
        uint256 debt = debtOf(user);
        // Debt-free is exactly zero by construction (full repay clamps).
        // slither-disable-next-line incorrect-equality
        if (debt == 0) return type(uint256).max;
        return liqWeightedCollateral(user) * WAD / debt;
    }

    // ── Liquidation ─────────────────────────────────────────────────────

    /// @notice Permissionless when HF < 1. Repays up to 50% of the debt in
    /// USDG and seizes `token` collateral with an 8% bonus, transferred
    /// directly to the liquidator — no in-contract swap. If the position
    /// is left with zero collateral and residual debt, the bad debt is
    /// written off against the staking insurance pool.
    function liquidate(address user, address token, uint256 repayAmount) external nonReentrant {
        if (repayAmount == 0) revert ZeroAmount();
        accrue();
        _syncK(user);
        if (healthFactor(user) >= WAD) revert NotLiquidatable();

        uint256 debt = debtOf(user);
        if (repayAmount > debt * CLOSE_FACTOR_BPS / 10_000) revert RepayTooLarge();

        uint256 px = oracle.price(token);
        uint256 seizeUnits = repayAmount * (10_000 + LIQ_BONUS_BPS) * WAD / (10_000 * px);
        uint256 held = collateralOf[user][token];
        if (seizeUnits > held) {
            // Cap at available collateral; scale the repay down pro-rata.
            seizeUnits = held;
            repayAmount = held * px * 10_000 / ((10_000 + LIQ_BONUS_BPS) * WAD);
            if (repayAmount == 0) revert ZeroAmount();
        }

        _reduceDebt(user, repayAmount);
        collateralOf[user][token] = held - seizeUnits;
        markets[token].totalDeposited -= uint128(seizeUnits);

        usdg.safeTransferFrom(msg.sender, address(this), repayAmount);
        IERC20(token).safeTransfer(msg.sender, seizeUnits);
        emit Liquidated(user, msg.sender, token, repayAmount, seizeUnits);

        _absorbBadDebt(user);
    }

    /// @dev Repay order: pool U first, then pool-K interest, then principal.
    function _reduceDebt(address user, uint256 amount) private {
        uint256 debtU = borrowSharesU[user] * borrowIndexU / WAD;
        uint256 fromU = amount > debtU ? debtU : amount;
        if (fromU > 0) {
            uint256 shares = fromU * WAD / borrowIndexU;
            uint256 held = borrowSharesU[user];
            borrowSharesU[user] = shares > held ? 0 : held - shares;
            totalBorrowSharesU -= shares > held ? held : shares;
            amount -= fromU;
        }
        // Early-exit sentinels on an already-clamped local, not state.
        // slither-disable-next-line incorrect-equality
        if (amount == 0) return;
        uint256 k = interestOwedK[user];
        uint256 fromK = amount > k ? k : amount;
        if (fromK > 0) {
            interestOwedK[user] = k - fromK;
            amount -= fromK;
        }
        // slither-disable-next-line incorrect-equality
        if (amount == 0) return;
        uint256 p = principalK[user];
        uint256 fromP = amount > p ? p : amount;
        principalK[user] = p - fromP;
        totalPrincipalK -= fromP;
    }

    /// @dev If the user has no collateral value left but debt remains,
    /// write it off and slash the staking pool for the KUDAN equivalent
    /// (at TWAP), routed to the buyback accumulator.
    function _absorbBadDebt(address user) private {
        uint256 debt = debtOf(user);
        // slither-disable-next-line incorrect-equality
        if (debt == 0) return;
        // Socialize once remaining collateral VALUE is negligible — not
        // when units hit exactly zero. Checking units let a borrower strand
        // the write-off forever with 1 wei of dust in a second market.
        address[] memory tokens = _userMarkets[user];
        uint256 residualValue = 0;
        for (uint256 i = 0; i < tokens.length; i++) {
            uint256 units = collateralOf[user][tokens[i]];
            if (units == 0) continue;
            residualValue += units * oracle.price(tokens[i]) / WAD;
            if (residualValue >= BAD_DEBT_DUST) return;
        }
        // Negligible collateral, positive debt: socialize.
        uint256 debtU = borrowSharesU[user] * borrowIndexU / WAD;
        if (debtU > 0) {
            totalBorrowSharesU -= borrowSharesU[user];
            borrowSharesU[user] = 0;
        }
        uint256 p = principalK[user];
        if (p > 0) {
            totalPrincipalK -= p;
            principalK[user] = 0;
        }
        interestOwedK[user] = 0;

        uint256 px = twap.kudanPriceUsdg();
        if (px == 0) revert BadTwap();
        uint256 kudanEquiv = debt * WAD / px;
        uint256 slashed = staking.slash(kudanEquiv);
        emit BadDebt(user, debt, slashed);
    }
}
