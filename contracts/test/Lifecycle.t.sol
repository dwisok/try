// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {VaultBase} from "./VaultBase.t.sol";

/// @notice Full protocol journey:
/// deposit → borrow → regime change → earnings → HF drop → liquidation
/// → bad-debt slash of the staking pool.
contract LifecycleTest is VaultBase {
    function test_FullLifecycle() public {
        // 0. Bob backstops the protocol with 500k staked KUDAN.
        kudan.transfer(bob, 500_000e18);
        vm.startPrank(bob);
        kudan.approve(address(staking), type(uint256).max);
        staking.stake(500_000e18);
        vm.stopPrank();

        // 1. Alice bridges in and deposits 100 xNVDA ($18,462) + stakes
        //    100k KUDAN for the GODAN tier (+200 bps LTV).
        vm.startPrank(alice);
        staking.stake(100_000e18);
        vault.depositCollateral(address(xnvda), 100e18);
        vm.stopPrank();
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 6700);

        // 2. Borrow a solid position during OPEN (comfortably under the
        //    12,370 max so later regime tightening alone can't sink it).
        uint256 maxB = vault.maxBorrowOf(alice); // 67% of 18,462 ≈ 12,370
        assertGt(maxB, 8_500e18);
        vm.prank(alice);
        vault.borrow(8_500e18);
        uint256 hfOpen = vault.healthFactor(alice);
        assertGt(hfOpen, 1e18);

        // 3. Regime change: warp into the weekend. LTV 45% + 2% = 47%,
        //    liq threshold 57% — the same debt is now much closer to the
        //    line, but grandfathered (no forced action).
        vm.warp(block.timestamp + 5 days); // Sat 2026-01-17 15:00 UTC
        _refreshFeeds();
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 4700);
        uint256 hfWeekend = vault.healthFactor(alice);
        assertLt(hfWeekend, hfOpen);

        // 4. Earnings watch: NVDA prints Monday. Arm the window; the
        //    schedule collapses to 40% (+2%) and HF tightens further.
        regime.armEarnings(
            address(xnvda), uint64(block.timestamp), uint64(block.timestamp + 4 days)
        );
        assertEq(vault.effectiveLtvBps(alice, address(xnvda)), 4200);
        uint256 hfEarnings = vault.healthFactor(alice);
        assertLt(hfEarnings, hfWeekend);
        assertGt(hfEarnings, 1e18, "still above water on the print eve");

        // 5. The print is a disaster: −45%. HF crosses 1.
        nvdaFeed.set(101.54e8);
        assertLt(vault.healthFactor(alice), 1e18);

        // 6. Permissionless liquidation: keeper repays the close factor,
        //    seizes xNVDA with the 8% bonus. HF improves but the crash was
        //    too deep to fully cure.
        uint256 debt = vault.debtOf(alice);
        uint256 hfCrash = vault.healthFactor(alice);
        vm.prank(keeper);
        vault.liquidate(alice, address(xnvda), debt / 2);
        assertGt(xnvda.balanceOf(keeper), 0);
        assertGt(vault.healthFactor(alice), hfCrash);

        // 7. Second leg down. Liquidators finish the position; residual
        //    debt is written off against the staking pool (slash → buyback).
        nvdaFeed.set(20e8);
        uint256 pooledBefore = staking.totalPooled();
        uint256 debtLeft = vault.debtOf(alice);
        vm.prank(keeper);
        vault.liquidate(alice, address(xnvda), debtLeft / 2);

        assertEq(vault.collateralOf(alice, address(xnvda)), 0, "fully seized");
        assertEq(vault.debtOf(alice), 0, "bad debt written off");
        assertLt(staking.totalPooled(), pooledBefore, "insurance slashed");
        assertGt(kudan.balanceOf(buyback), 0, "slash routed to buyback");

        // 8. Bob (staker) took the pro-rata hit.
        assertLt(staking.stakedOf(bob), 500_000e18);

        // 9. Suppliers stayed solvent throughout; LP can still exit pro rata.
        uint256 exitable = vault.maxWithdraw(lp) / 2;
        vm.prank(lp);
        vault.withdraw(exitable, lp, lp);
    }
}
