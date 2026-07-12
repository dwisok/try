// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {KudanToken} from "../src/KudanToken.sol";
import {KudanVault} from "../src/KudanVault.sol";
import {KudanStaking} from "../src/KudanStaking.sol";
import {OracleRouter} from "../src/OracleRouter.sol";
import {RegimeController} from "../src/RegimeController.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockAggregator} from "../src/mocks/MockAggregator.sol";
import {MockPyth} from "../src/mocks/MockPyth.sol";
import {MockTwap} from "../src/mocks/MockTwap.sol";

/// @dev Bounded random walk over the whole protocol surface.
contract VaultHandler is Test {
    KudanVault public vault;
    MockERC20 public usdg;
    MockERC20 public xnvda;
    MockAggregator public feed;
    KudanStaking public staking;
    KudanToken public kudan;

    address[3] public actors;
    uint256 public sumSupplied;
    uint256 public sumWithdrawn;

    constructor(
        KudanVault vault_,
        MockERC20 usdg_,
        MockERC20 xnvda_,
        MockAggregator feed_,
        KudanStaking staking_,
        KudanToken kudan_
    ) {
        vault = vault_;
        usdg = usdg_;
        xnvda = xnvda_;
        feed = feed_;
        staking = staking_;
        kudan = kudan_;
        actors[0] = makeAddr("actor0");
        actors[1] = makeAddr("actor1");
        actors[2] = makeAddr("actor2");
        for (uint256 i = 0; i < 3; i++) {
            usdg.mint(actors[i], 10_000_000e18);
            xnvda.mint(actors[i], 100_000e18);
            vm.startPrank(actors[i]);
            usdg.approve(address(vault), type(uint256).max);
            xnvda.approve(address(vault), type(uint256).max);
            vm.stopPrank();
        }
    }

    function _actor(uint256 seed) private view returns (address) {
        return actors[seed % 3];
    }

    function supply(uint256 seed, uint256 amount) external {
        amount = bound(amount, 1e18, 1_000_000e18);
        vm.prank(_actor(seed));
        try vault.deposit(amount, _actor(seed)) {
            sumSupplied += amount;
        } catch {}
    }

    function withdrawSupply(uint256 seed, uint256 amount) external {
        address a = _actor(seed);
        uint256 max = vault.maxWithdraw(a);
        if (max == 0) return;
        amount = bound(amount, 1, max);
        vm.prank(a);
        try vault.withdraw(amount, a, a) {
            sumWithdrawn += amount;
        } catch {}
    }

    function depositCollateral(uint256 seed, uint256 amount) external {
        amount = bound(amount, 1e15, 10_000e18);
        vm.prank(_actor(seed));
        try vault.depositCollateral(address(xnvda), amount) {} catch {}
    }

    function withdrawCollateral(uint256 seed, uint256 amount) external {
        address a = _actor(seed);
        uint256 held = vault.collateralOf(a, address(xnvda));
        if (held == 0) return;
        amount = bound(amount, 1, held);
        vm.prank(a);
        try vault.withdrawCollateral(address(xnvda), amount) {} catch {}
    }

    function borrow(uint256 seed, uint256 amount) external {
        amount = bound(amount, 1e18, 100_000e18);
        vm.prank(_actor(seed));
        try vault.borrow(amount) {} catch {}
    }

    function repay(uint256 seed, uint256 amount) external {
        amount = bound(amount, 1e18, 200_000e18);
        vm.prank(_actor(seed));
        try vault.repay(amount) {} catch {}
    }

    function movePrice(uint256 pct) external {
        pct = bound(pct, 50, 150);
        int256 answer = feed.answer();
        feed.set(answer * int256(pct) / 100);
    }

    function warp(uint256 dt) external {
        dt = bound(dt, 1 hours, 3 days);
        vm.warp(block.timestamp + dt);
        // Keep the feed fresh so views/liquidations don't dead-end.
        feed.set(feed.answer());
    }

    function liquidateSomeone(uint256 seed, uint256 amount) external {
        address target = _actor(seed + 1);
        if (vault.healthFactor(target) >= 1e18) return;
        uint256 debt = vault.debtOf(target);
        amount = bound(amount, 1, debt / 2 + 1);
        address liq = _actor(seed);
        vm.prank(liq);
        try vault.liquidate(target, address(xnvda), amount) {} catch {}
    }

    function harvest() external {
        try vault.harvestFees() {} catch {}
    }

    function actorList() external view returns (address[3] memory) {
        return actors;
    }
}

contract InvariantsTest is StdInvariant, Test {
    KudanToken kudan;
    MockERC20 usdg;
    MockERC20 xnvda;
    MockAggregator feed;
    MockPyth pyth;
    MockTwap twap;
    OracleRouter oracle;
    RegimeController regime;
    KudanStaking staking;
    KudanVault vault;
    VaultHandler handler;
    address buyback = makeAddr("buyback");

    function setUp() public {
        vm.warp(1_768_230_000); // Mon 2026-01-12 15:00 UTC
        kudan = new KudanToken();
        usdg = new MockERC20("USDG", "USDG", 18);
        xnvda = new MockERC20("xNVDA", "xNVDA", 18);
        pyth = new MockPyth();
        twap = new MockTwap();
        oracle = new OracleRouter(address(this), pyth);
        regime = new RegimeController(address(this), 52_200, 75_600);
        staking = new KudanStaking(address(this), IERC20(address(kudan)), IERC20(address(usdg)));
        vault = new KudanVault(
            address(this),
            IERC20(address(usdg)),
            IERC20(address(kudan)),
            oracle,
            regime,
            staking,
            twap,
            buyback
        );
        staking.setVault(address(vault), buyback);
        feed = new MockAggregator(8, 184.62e8);
        // Generous heartbeat: the handler warps up to 3 days.
        oracle.setFeed(address(xnvda), feed, bytes32(0), 30 days, 200);
        vault.addMarket(address(xnvda), 10_000, type(uint128).max);

        handler = new VaultHandler(vault, usdg, xnvda, feed, staking, kudan);
        targetContract(address(handler));
    }

    /// @notice Collateral accounting: the vault holds at least the sum of
    /// per-user collateral, which equals the market's totalDeposited.
    function invariant_CollateralAccounting() public view {
        address[3] memory actors = handler.actorList();
        uint256 sum;
        for (uint256 i = 0; i < 3; i++) {
            sum += vault.collateralOf(actors[i], address(xnvda));
        }
        (,, uint128 dep,) = vault.markets(address(xnvda));
        assertEq(sum, uint256(dep), "sum(userCollateral) == totalDeposited");
        assertGe(xnvda.balanceOf(address(vault)), sum, "vault holds the collateral");
    }

    /// @notice totalDebt never exceeds what was actually supplied: every
    /// borrowed USDG left the vault, so debt <= inflows - cash still there.
    function invariant_DebtBackedBySupply() public view {
        uint256 debt = vault.totalDebtU() + vault.totalPrincipalK();
        uint256 cash = usdg.balanceOf(address(vault));
        // All debt is cash that was supplied and lent out.
        assertLe(debt, handler.sumSupplied() + 1e18, "debt <= supplied");
        // Solvency: assets under management are backed by cash + claims.
        assertLe(vault.totalAssets(), cash + debt + 1e18, "totalAssets backed");
    }

    /// @notice Share solvency: redeeming every share never claims more
    /// than totalAssets.
    function invariant_ShareSolvency() public view {
        assertLe(
            vault.convertToAssets(vault.totalSupply()), vault.totalAssets() + 2, "shares <= assets"
        );
    }

    /// @notice Borrow-shares bookkeeping matches per-user state.
    function invariant_BorrowSharesConsistent() public view {
        address[3] memory actors = handler.actorList();
        uint256 sumShares;
        uint256 sumPrincipal;
        for (uint256 i = 0; i < 3; i++) {
            sumShares += vault.borrowSharesU(actors[i]);
            sumPrincipal += vault.principalK(actors[i]);
        }
        assertEq(sumShares, vault.totalBorrowSharesU(), "borrow shares");
        assertEq(sumPrincipal, vault.totalPrincipalK(), "pool-K principal");
    }
}
