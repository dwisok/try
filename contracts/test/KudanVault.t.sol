// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {VaultBase} from "./VaultBase.t.sol";
import {KudanVault} from "../src/KudanVault.sol";
import {RegimeController} from "../src/RegimeController.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {OracleRouter} from "../src/OracleRouter.sol";

contract KudanVaultTest is VaultBase {
    // ── ERC4626 liquidity side ──────────────────────────────────────────

    function test_FirstDepositBurnsDeadShares() public {
        assertEq(vault.balanceOf(vault.DEAD_ADDRESS()), vault.DEAD_SHARES());
        assertEq(vault.balanceOf(lp), 1_000_000e18 - vault.DEAD_SHARES());
    }

    function test_FirstDepositTooSmallReverts() public {
        KudanVault fresh = new KudanVault(
            address(this),
            IERC20(address(usdg)),
            IERC20(address(kudan)),
            oracle,
            regime,
            staking,
            twap,
            buyback
        );
        usdg.mint(address(this), 10e18);
        usdg.approve(address(fresh), type(uint256).max);
        vm.expectRevert(KudanVault.SeedTooSmall.selector);
        fresh.deposit(1e3, address(this));
        fresh.deposit(1e18, address(this)); // fine
    }

    function test_InflationAttackBounded() public {
        KudanVault fresh = new KudanVault(
            address(this),
            IERC20(address(usdg)),
            IERC20(address(kudan)),
            oracle,
            regime,
            staking,
            twap,
            buyback
        );
        address attacker = makeAddr("attacker");
        address victim = makeAddr("victim");
        usdg.mint(attacker, 1_000_000e18);
        usdg.mint(victim, 10_000e18);

        vm.startPrank(attacker);
        usdg.approve(address(fresh), type(uint256).max);
        fresh.deposit(1e18, attacker);
        // Donation to inflate share price.
        usdg.transfer(address(fresh), 500_000e18);
        vm.stopPrank();

        vm.startPrank(victim);
        usdg.approve(address(fresh), type(uint256).max);
        uint256 shares = fresh.deposit(10_000e18, victim);
        vm.stopPrank();

        // Victim must not be wiped out: withdrawable within 2% of deposit.
        uint256 back = fresh.previewRedeem(shares);
        assertGt(shares, 0);
        assertGt(back, 9_800e18);
    }

    function test_SupplyWithdrawRoundTrip() public {
        uint256 before = usdg.balanceOf(lp);
        vm.prank(lp);
        vault.withdraw(100_000e18, lp, lp);
        assertEq(usdg.balanceOf(lp), before + 100_000e18);
    }

    function test_MaxWithdrawLimitedByCash() public {
        _depositNvda(alice, 500e18);
        vm.prank(alice);
        vault.borrow(50_000e18);
        // 1M supplied, 50k lent out → at most 950k withdrawable.
        assertLe(vault.maxWithdraw(lp), 950_000e18);
    }

    // ── Collateral ──────────────────────────────────────────────────────

    function test_DepositWithdrawCollateral() public {
        _depositNvda(alice, 100e18);
        assertEq(vault.collateralOf(alice, address(xnvda)), 100e18);
        (,, uint128 dep,) = vault.markets(address(xnvda));
        assertEq(dep, 100e18);

        vm.prank(alice);
        vault.withdrawCollateral(address(xnvda), 100e18);
        assertEq(vault.collateralOf(alice, address(xnvda)), 0);
        assertEq(xnvda.balanceOf(alice), 1_000e18);
    }

    function test_UnlistedMarketReverts() public {
        MockERC20 rogue = new MockERC20("rogue", "RGE", 18);
        rogue.mint(alice, 1e18);
        vm.startPrank(alice);
        rogue.approve(address(vault), 1e18);
        vm.expectRevert(abi.encodeWithSelector(KudanVault.MarketNotListed.selector, address(rogue)));
        vault.depositCollateral(address(rogue), 1e18);
        vm.stopPrank();
    }

    function test_SupplyCapEnforced() public {
        vault.setMarketParams(address(xnvda), 10_000, uint128(50e18));
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(KudanVault.SupplyCapExceeded.selector, address(xnvda)));
        vault.depositCollateral(address(xnvda), 51e18);
    }

    function test_WithdrawBeyondLtvReverts() public {
        _depositNvda(alice, 100e18);
        vm.startPrank(alice);
        vault.borrow(10_000e18);
        vm.expectRevert(KudanVault.LtvExceeded.selector);
        vault.withdrawCollateral(address(xnvda), 90e18);
        vm.stopPrank();
    }

    // ── LTV composition ─────────────────────────────────────────────────

    function test_EffectiveLtvComposition() public {
        // OPEN: xNVDA 65% × 100%, xMSTR 65% × 75%.
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 6500);
        assertEq(vault.effectiveLtvBps(alice, address(xmstr)), 4875);

        // Weekend: 45% schedule.
        vm.warp(OPEN_TS + 5 days); // Sat 2026-01-17
        _refreshFeeds();
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 4500);
        vm.warp(OPEN_TS);
        _refreshFeeds();

        // Tier 2 staking boost (+200 bps).
        vm.prank(alice);
        staking.stake(100_000e18);
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 6700);

        // Earnings override → 40% schedule (+ boost).
        regime.armEarnings(address(xnvda), uint64(block.timestamp), uint64(block.timestamp + 2 days));
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 4200);
    }

    function test_EffectiveLtvCappedAt80() public {
        regime.setRegimeLtv(RegimeController.Regime.OPEN, 8000);
        vm.prank(alice);
        staking.stake(1_000_000e18); // +500 bps → would be 8500
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 8000);
    }

    // ── Borrow / repay (pool U) ─────────────────────────────────────────

    function test_BorrowWithinLtv() public {
        _depositNvda(alice, 100e18); // $18,462
        vm.prank(alice);
        vault.borrow(10_000e18);
        assertEq(usdg.balanceOf(alice), 110_000e18);
        assertEq(vault.debtOf(alice), 10_000e18);
        assertGt(vault.healthFactor(alice), 1e18);
    }

    function test_BorrowBeyondLtvReverts() public {
        _depositNvda(alice, 100e18);
        uint256 maxB = vault.maxBorrowOf(alice); // 65% of 18,462
        vm.prank(alice);
        vm.expectRevert(KudanVault.LtvExceeded.selector);
        vault.borrow(maxB + 1e18);
    }

    function test_AccrualIncreasesDebtMonotonically() public {
        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(10_000e18);
        uint256 d0 = vault.debtOf(alice);
        vm.warp(block.timestamp + 1 hours);
        uint256 d1 = vault.debtOf(alice);
        vm.warp(block.timestamp + 1 days);
        uint256 d2 = vault.debtOf(alice);
        assertGt(d1, d0);
        assertGt(d2, d1);
    }

    function test_SuppliersEarnHalfTheInterest() public {
        _depositNvda(alice, 500e18);
        vm.prank(alice);
        vault.borrow(60_000e18);
        uint256 assets0 = vault.totalAssets();
        vm.warp(block.timestamp + 365 days);
        _refreshFeeds();
        vault.accrue();
        uint256 grown = vault.totalAssets() - assets0;
        uint256 fees = vault.feesOwedBuyback() + vault.feesOwedStaking();
        // 50% to suppliers, 25+25% to fees.
        assertApproxEqRel(grown, fees, 0.01e18);
        assertGt(grown, 0);
    }

    function test_RepayFullClearsDebt() public {
        _depositNvda(alice, 100e18);
        vm.startPrank(alice);
        vault.borrow(10_000e18);
        vm.warp(block.timestamp + 30 days);
        _refreshFeeds();
        vault.repay(type(uint256).max);
        vm.stopPrank();
        assertEq(vault.debtOf(alice), 0);
    }

    function test_HarvestFeesSplitsBuybackAndStaking() public {
        // Someone must stake so notifyFee has active shares.
        vm.prank(alice);
        staking.stake(10_000e18);

        _depositNvda(alice, 500e18);
        vm.startPrank(alice);
        vault.borrow(60_000e18);
        vm.warp(block.timestamp + 180 days);
        _refreshFeeds();
        vault.repay(type(uint256).max); // interest lands as cash
        vm.stopPrank();

        uint256 owedB = vault.feesOwedBuyback();
        uint256 owedS = vault.feesOwedStaking();
        assertGt(owedB, 0);
        assertEq(owedB, owedS);

        vault.harvestFees();
        assertEq(usdg.balanceOf(buyback), owedB);
        assertEq(usdg.balanceOf(address(staking)), owedS);
        assertEq(vault.feesOwedBuyback(), 0);
        assertEq(vault.feesOwedStaking(), 0);
    }

    // ── payInKudan (pool K) ─────────────────────────────────────────────

    function test_SetPayInKudanRequiresZeroDebt() public {
        _depositNvda(alice, 100e18);
        vm.startPrank(alice);
        vault.borrow(1_000e18);
        vm.expectRevert(KudanVault.DebtOutstanding.selector);
        vault.setPayInKudan(true);
        vm.stopPrank();
    }

    function test_KudanPoolAccruesAt80PctAndSettlesInKudan() public {
        _depositNvda(alice, 100e18);
        xnvda.mint(bob, 100e18);
        usdg.mint(bob, 50_000e18);
        vm.startPrank(bob);
        xnvda.approve(address(vault), type(uint256).max);
        usdg.approve(address(vault), type(uint256).max);
        vault.depositCollateral(address(xnvda), 100e18);
        vm.stopPrank();

        // Alice pool U, Bob pool K — same principal, same window.
        vm.prank(bob);
        vault.setPayInKudan(true);
        vm.prank(alice);
        vault.borrow(10_000e18);
        vm.prank(bob);
        vault.borrow(10_000e18);

        vm.warp(block.timestamp + 365 days);
        _refreshFeeds();
        vault.accrue();

        uint256 interestU = vault.debtOf(alice) - 10_000e18;
        uint256 interestK = vault.debtOf(bob) - 10_000e18;
        assertGt(interestU, 0);
        // Pool K accrues at 80% of the rate (simple vs compounding gives
        // a small extra gap — allow 3%).
        assertApproxEqRel(interestK, interestU * 8000 / 10_000, 0.03e18);

        // Repay: interest pulled in KUDAN at TWAP (0.5 USDG/KUDAN).
        kudan.transfer(bob, 100_000e18);
        vm.startPrank(bob);
        kudan.approve(address(vault), type(uint256).max);
        uint256 kudanBefore = kudan.balanceOf(bob);
        vault.repay(type(uint256).max);
        vm.stopPrank();

        uint256 kudanPaid = kudanBefore - kudan.balanceOf(bob);
        assertApproxEqRel(kudanPaid, interestK * 2, 0.001e18); // 1/0.5 = 2×
        assertEq(kudan.balanceOf(buyback), kudanPaid);
        assertEq(vault.debtOf(bob), 0);
    }

    // ── Pause semantics ─────────────────────────────────────────────────

    function test_PauseGatesDepositsAndBorrowsOnly() public {
        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(1_000e18);

        vault.setGuardian(bob);
        vm.prank(bob);
        vault.setPaused(true);

        vm.startPrank(alice);
        vm.expectRevert(KudanVault.IsPaused.selector);
        vault.depositCollateral(address(xnvda), 1e18);
        vm.expectRevert(KudanVault.IsPaused.selector);
        vault.borrow(1e18);
        vm.expectRevert(KudanVault.IsPaused.selector);
        vault.deposit(1e18, alice);
        // Repay and withdraw must always work.
        vault.repay(500e18);
        vault.withdrawCollateral(address(xnvda), 1e18);
        vm.stopPrank();

        vm.prank(lp);
        vault.withdraw(1e18, lp, lp);
    }

    function test_PauseOnlyGuardianOrOwner() public {
        vm.prank(alice);
        vm.expectRevert(KudanVault.NotGuardian.selector);
        vault.setPaused(true);
        vault.setPaused(true); // owner works
        assertTrue(vault.paused());
    }

    // ── Liquidation ─────────────────────────────────────────────────────

    /// @dev Drop the price so HF lands just below 1 (0.95): liquidation
    /// can only improve HF when HF > liqTh × 1.08 ≈ 0.81.
    function _underwater() internal returns (uint256 debt) {
        _depositNvda(alice, 100e18); // $18,462
        vm.prank(alice);
        vault.borrow(12_000e18); // max
        // HF = 100 × px × 0.75 / 12,000 = 0.95 → px = 152.
        nvdaFeed.set(152e8);
        debt = vault.debtOf(alice);
        assertLt(vault.healthFactor(alice), 1e18);
    }

    function test_LiquidationHappyPath() public {
        uint256 debt = _underwater();
        uint256 hfBefore = vault.healthFactor(alice);
        uint256 repayAmt = debt / 2;

        vm.prank(keeper);
        vault.liquidate(alice, address(xnvda), repayAmt);

        // Keeper received collateral with the 8% bonus.
        uint256 expectedUnits = repayAmt * 10_800 * 1e18 / (10_000 * 152e18);
        assertApproxEqRel(xnvda.balanceOf(keeper), expectedUnits, 0.0001e18);
        assertApproxEqAbs(vault.debtOf(alice), debt - repayAmt, 1e6);
        assertGt(vault.healthFactor(alice), hfBefore);
    }

    function test_LiquidationCloseFactorEnforced() public {
        uint256 debt = _underwater();
        vm.prank(keeper);
        vm.expectRevert(KudanVault.RepayTooLarge.selector);
        vault.liquidate(alice, address(xnvda), debt / 2 + 1e18);
    }

    function test_LiquidationRevertsWhenHealthy() public {
        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(1_000e18);
        vm.prank(keeper);
        vm.expectRevert(KudanVault.NotLiquidatable.selector);
        vault.liquidate(alice, address(xnvda), 100e18);
    }

    function test_BadDebtSlashesStaking() public {
        // Bob stakes 200k KUDAN into the insurance pool.
        kudan.transfer(bob, 200_000e18);
        vm.startPrank(bob);
        kudan.approve(address(staking), type(uint256).max);
        staking.stake(200_000e18);
        vm.stopPrank();
        uint256 pooledBefore = staking.totalPooled();

        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(12_000e18);
        // Crash 95%: collateral worth ~$923 vs $12k debt.
        nvdaFeed.set(9.23e8);
        assertLt(vault.healthFactor(alice), 1e18);

        // Seize everything: 900 USDG would seize 105 units > 100 held, so
        // the vault caps at 100 units and scales the repay down pro-rata.
        vm.prank(keeper);
        vault.liquidate(alice, address(xnvda), 900e18);

        assertEq(vault.collateralOf(alice, address(xnvda)), 0);
        assertEq(vault.debtOf(alice), 0, "bad debt written off");
        assertLt(staking.totalPooled(), pooledBefore, "staking slashed");
        assertGt(kudan.balanceOf(buyback), 0, "slash routed to buyback");
    }

    function test_HealthFactorNoDebtIsMax() public {
        _depositNvda(alice, 100e18);
        assertEq(vault.healthFactor(alice), type(uint256).max);
    }

    // ── Admin ───────────────────────────────────────────────────────────

    function test_AddMarketOnlyOwner() public {
        MockERC20 t = new MockERC20("t", "T", 18);
        vm.prank(alice);
        vm.expectRevert();
        vault.addMarket(address(t), 10_000, 1e18);
    }

    function test_AddMarketTwiceReverts() public {
        vm.expectRevert(abi.encodeWithSelector(KudanVault.MarketAlreadyListed.selector, address(xnvda)));
        vault.addMarket(address(xnvda), 10_000, 1e18);
    }

    function test_StaleOraclePriceBlocksBorrow() public {
        _depositNvda(alice, 100e18);
        vm.warp(block.timestamp + 2 hours); // heartbeat 3600 exceeded
        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(OracleRouter.StalePrice.selector, address(xnvda), OPEN_TS)
        );
        vault.borrow(1_000e18);
    }
}
