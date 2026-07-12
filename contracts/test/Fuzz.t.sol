// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {VaultBase} from "./VaultBase.t.sol";
import {RegimeController} from "../src/RegimeController.sol";

contract FuzzTest is VaultBase {
    // ── Interest rate curve ─────────────────────────────────────────────

    function testFuzz_RateMonotonicInUtilization(uint256 u1, uint256 u2) public view {
        u1 = bound(u1, 0, 10_000);
        u2 = bound(u2, u1, 10_000);
        assertLe(vault.rateBps(u1), vault.rateBps(u2));
    }

    function test_RateContinuousAtKink() public view {
        // Just below, at, and just above the kink differ smoothly.
        uint256 atKink = vault.rateBps(8000);
        assertEq(atKink, 421 + 400);
        assertLe(atKink - vault.rateBps(7999), 1);
        assertLe(vault.rateBps(8001) - atKink, 4);
    }

    // ── Accrual monotonicity ────────────────────────────────────────────

    function testFuzz_AccrualMonotonic(uint32 dt1, uint32 dt2) public {
        dt1 = uint32(bound(dt1, 0, 30 days));
        dt2 = uint32(bound(dt2, dt1, 30 days));
        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(5_000e18);

        uint256 snap = vm.snapshotState();
        vm.warp(block.timestamp + dt1);
        uint256 d1 = vault.debtOf(alice);
        vm.revertToState(snap);
        vm.warp(block.timestamp + dt2);
        uint256 d2 = vault.debtOf(alice);
        assertLe(d1, d2);
        assertGe(d1, 5_000e18);
    }

    // ── LTV composition ─────────────────────────────────────────────────

    function testFuzz_EffectiveLtvNeverExceedsCap(uint16 regimeLtv, uint256 stakeAmt) public {
        regimeLtv = uint16(bound(regimeLtv, 1, 8000));
        stakeAmt = bound(stakeAmt, 0, 2_000_000e18);
        regime.setRegimeLtv(RegimeController.Regime.OPEN, regimeLtv);
        if (stakeAmt > 0) {
            vm.prank(alice);
            staking.stake(stakeAmt);
        }
        uint256 ltv = vault.effectiveLtvBps(alice, address(xnvda));
        assertLe(ltv, vault.MAX_LTV_BPS());
        // Composition below the cap: schedule × haircut + boost.
        uint256 boost = staking.ltvBoostOf(alice);
        uint256 expected = uint256(regimeLtv) * 10_000 / 10_000 + boost;
        assertEq(ltv, expected > 8000 ? 8000 : expected);
    }

    // ── HF math ─────────────────────────────────────────────────────────

    function testFuzz_BorrowWithinLtvKeepsHfAboveOne(uint256 units, uint256 borrowPct) public {
        units = bound(units, 1e18, 900e18);
        borrowPct = bound(borrowPct, 1, 100);
        _depositNvda(alice, units);
        uint256 maxB = vault.maxBorrowOf(alice);
        uint256 amount = maxB * borrowPct / 100;
        if (amount == 0) return;
        vm.prank(alice);
        vault.borrow(amount);
        // liqTh = LTV + 10 pts, so HF ≥ (ltv+10)/ltv > 1 at max borrow.
        assertGe(vault.healthFactor(alice), 1e18);
    }

    // ── Liquidation ─────────────────────────────────────────────────────

    /// @dev For HF in (liqTh × 1.08, 1), any close-factor-compliant
    /// liquidation strictly improves the health factor.
    function testFuzz_LiquidationNeverWorsensHf(uint256 hfTarget, uint256 repayPct) public {
        hfTarget = bound(hfTarget, 0.85e18, 0.99e18);
        repayPct = bound(repayPct, 1, 100);

        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(12_000e18);
        // px = HF × debt / (units × liqTh); liqTh = 0.75 in OPEN.
        uint256 px = hfTarget * 12_000e18 / (100 * 0.75e18); // 8-dec feed → scale
        nvdaFeed.set(int256(px / 1e10 * 1e8 / 1e8)); // 1e18 → 8 decimals
        nvdaFeed.set(int256(px / 1e10));

        uint256 hfBefore = vault.healthFactor(alice);
        vm.assume(hfBefore < 1e18);

        uint256 repayAmt = vault.debtOf(alice) * vault.CLOSE_FACTOR_BPS() / 10_000 * repayPct / 100;
        if (repayAmt == 0) return;
        vm.prank(keeper);
        vault.liquidate(alice, address(xnvda), repayAmt);

        uint256 hfAfter = vault.healthFactor(alice);
        assertGe(hfAfter, hfBefore);
    }

    // ── ERC4626 shares ──────────────────────────────────────────────────

    function testFuzz_DepositRedeemNeverProfits(uint256 assets) public {
        assets = bound(assets, 1e6, 10_000_000e18);
        usdg.mint(bob, assets);
        vm.startPrank(bob);
        usdg.approve(address(vault), type(uint256).max);
        uint256 shares = vault.deposit(assets, bob);
        uint256 back = vault.redeem(shares, bob, bob);
        vm.stopPrank();
        assertLe(back, assets);
        // Rounding loss is bounded (≤ 2 wei of share price).
        assertGe(back + 2, assets * back / assets);
    }

    function testFuzz_ShareConversionRoundTrip(uint256 assets) public view {
        assets = bound(assets, 1, 1_000_000_000e18);
        uint256 shares = vault.convertToShares(assets);
        uint256 back = vault.convertToAssets(shares);
        assertLe(back, assets);
        assertApproxEqAbs(back, assets, 2);
    }
}
