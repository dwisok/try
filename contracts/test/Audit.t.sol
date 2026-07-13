// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {VaultBase} from "./VaultBase.t.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {KudanVault} from "../src/KudanVault.sol";

/// @notice Regression tests for the internal security review findings.
/// Each originated as a PoC that reproduced the bug; they now assert the
/// FIXED behavior and fail if a regression reintroduces the issue.
contract AuditTest is VaultBase {
    // ────────────────────────────────────────────────────────────────────
    // FINDING 1 (FIXED): with no active stakers, harvestFees must keep the
    // staking cut owed instead of leaking it into LP share price.
    // ────────────────────────────────────────────────────────────────────
    function test_StakingFeeKeptOwedWhenNoActiveStakers() public {
        // Alice opens a pool-U borrow so interest (and thus fees) accrue.
        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(10_000e18);

        // Let a month of interest accrue.
        vm.warp(block.timestamp + 30 days);
        _refreshFeeds();

        // Snapshot before harvest.
        vault.accrue();
        uint256 owedStakingBefore = vault.feesOwedStaking();
        assertGt(owedStakingBefore, 0, "staking fees should have accrued");
        uint256 totalAssetsBefore = vault.totalAssets();

        // No one has staked -> activeShares == 0 inside notifyFee.
        assertEq(staking.totalShares(), 0);

        vault.harvestFees();

        // FIXED: notifyFee accepted nothing, so the staking cut stays owed.
        assertEq(vault.feesOwedStaking(), owedStakingBefore, "staking cut stays owed");
        assertEq(usdg.balanceOf(address(staking)), 0, "nothing pushed while empty");
        // LP value did NOT jump: the un-streamed cut is still reserved.
        assertEq(vault.totalAssets(), totalAssetsBefore, "no leak into LP value");

        // A staker joins, then a second harvest streams the reserved cut.
        kudan.transfer(bob, 50_000e18);
        vm.startPrank(bob);
        kudan.approve(address(staking), type(uint256).max);
        staking.stake(50_000e18);
        vm.stopPrank();
        vault.harvestFees();
        assertEq(vault.feesOwedStaking(), 0, "cut now streamed");
        assertEq(usdg.balanceOf(address(staking)), owedStakingBefore, "staker received the cut");
    }

    // ────────────────────────────────────────────────────────────────────
    // FINDING 2 (FIXED): bad debt is socialized once residual collateral
    // VALUE is negligible — dust units in a second market can no longer
    // strand the write-off.
    // ────────────────────────────────────────────────────────────────────
    function test_BadDebtSocializedDespiteDustInSecondMarket() public {
        // Seed the insurance pool so we can observe whether it gets slashed.
        address staker = makeAddr("staker");
        kudan.transfer(staker, 500_000e18);
        vm.startPrank(staker);
        kudan.approve(address(staking), type(uint256).max);
        staking.stake(500_000e18);
        vm.stopPrank();

        // Alice: large NVDA position + 1 wei of MSTR dust.
        _depositNvda(alice, 100e18);
        vm.startPrank(alice);
        vault.depositCollateral(address(xmstr), 1); // 1 wei dust
        // Borrow near the NVDA-backed max.
        vault.borrow(11_000e18);
        vm.stopPrank();

        // Crash both stock prices hard -> deeply insolvent.
        nvdaFeed.set(1e8); // $1
        mstrFeed.set(1e8); // $1
        assertLt(vault.healthFactor(alice), 1e18, "must be liquidatable");

        // Liquidator drains ALL of the NVDA collateral (cap branch zeroes it).
        vm.prank(keeper);
        vault.liquidate(alice, address(xnvda), 5000e18); // within close factor; seize cap zeroes NVDA

        // NVDA collateral is now exactly zero, but 1 wei of MSTR remains.
        assertEq(vault.collateralOf(alice, address(xnvda)), 0, "nvda drained");
        assertEq(vault.collateralOf(alice, address(xmstr)), 1, "mstr dust remains");

        // FIXED: 1 wei of $1 MSTR is far below BAD_DEBT_DUST, so the write-off
        // fires — insurance pool slashed, debt zeroed, slash routed to buyback.
        assertEq(vault.debtOf(alice), 0, "bad debt socialized despite dust");
        assertLt(staking.totalPooled(), 500_000e18, "insurance pool slashed");
        assertGt(kudan.balanceOf(buyback), 0, "slash routed to buyback");
    }

    // ────────────────────────────────────────────────────────────────────
    // CONTROL: single-market insolvency DOES socialize correctly (proves the
    // above is specifically the multi-market / dust early-return gap).
    // ────────────────────────────────────────────────────────────────────
    function test_BadDebtSocializedSingleMarket() public {
        address staker = makeAddr("staker2");
        kudan.transfer(staker, 500_000e18);
        vm.startPrank(staker);
        kudan.approve(address(staking), type(uint256).max);
        staking.stake(500_000e18);
        vm.stopPrank();

        _depositNvda(alice, 100e18);
        vm.prank(alice);
        vault.borrow(11_000e18);

        nvdaFeed.set(1e8); // crash
        assertLt(vault.healthFactor(alice), 1e18);

        vm.prank(keeper);
        vault.liquidate(alice, address(xnvda), 5000e18);

        assertEq(vault.collateralOf(alice, address(xnvda)), 0);
        // Here socialization fires: pool slashed, debt zeroed.
        assertLt(staking.totalPooled(), 500_000e18, "insurance pool WAS slashed");
        assertEq(vault.debtOf(alice), 0, "debt written off");
    }
}
