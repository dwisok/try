// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {KudanStaking} from "../src/KudanStaking.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";

contract KudanStakingTest is Test {
    KudanStaking internal staking;
    MockERC20 internal kudan;
    MockERC20 internal usdg;

    address internal timelock;
    address internal vault;
    address internal slashReceiver;
    address internal alice;
    address internal bob;

    function setUp() public {
        vm.warp(1_768_230_000);
        timelock = makeAddr("timelock");
        vault = makeAddr("vault");
        slashReceiver = makeAddr("slashReceiver");
        alice = makeAddr("alice");
        bob = makeAddr("bob");

        kudan = new MockERC20("Kudan", "KUDAN", 18);
        usdg = new MockERC20("Global Dollar", "USDG", 18);
        staking = new KudanStaking(timelock, IERC20(address(kudan)), IERC20(address(usdg)));

        vm.prank(timelock);
        staking.setVault(vault, slashReceiver);
    }

    function _stake(address user, uint256 amount) internal {
        kudan.mint(user, amount);
        vm.startPrank(user);
        kudan.approve(address(staking), amount);
        staking.stake(amount);
        vm.stopPrank();
    }

    function _notifyFee(uint256 amount) internal {
        usdg.mint(vault, amount);
        vm.startPrank(vault);
        usdg.approve(address(staking), amount);
        staking.notifyFee(amount);
        vm.stopPrank();
    }

    // ── Staking / shares ────────────────────────────────────────────────

    function test_StakeMintsSharesOneToOneInitially() public {
        _stake(alice, 1_000e18);
        assertEq(staking.sharesOf(alice), 1_000e18);
        assertEq(staking.totalShares(), 1_000e18);
        assertEq(staking.totalPooled(), 1_000e18);
        assertEq(staking.stakedOf(alice), 1_000e18);
        assertEq(kudan.balanceOf(address(staking)), 1_000e18);

        // No slash yet, so the rate is still 1:1 for the next staker.
        _stake(bob, 500e18);
        assertEq(staking.sharesOf(bob), 500e18);
        assertEq(staking.stakedOf(bob), 500e18);
    }

    function test_StakeZeroReverts() public {
        vm.prank(alice);
        vm.expectRevert(KudanStaking.ZeroAmount.selector);
        staking.stake(0);
    }

    // ── Tiers / boosts / discounts ──────────────────────────────────────

    function test_TierThresholdsExact() public {
        _stake(alice, 9_999e18);
        assertEq(staking.tierOf(alice), 0);

        address t1 = makeAddr("t1");
        _stake(t1, 10_000e18);
        assertEq(staking.tierOf(t1), 1);

        address t2 = makeAddr("t2");
        _stake(t2, 100_000e18);
        assertEq(staking.tierOf(t2), 2);

        address t3 = makeAddr("t3");
        _stake(t3, 1e24); // 1,000,000e18
        assertEq(staking.tierOf(t3), 3);
    }

    function test_BoostsAndDiscountsPerTier() public {
        address t0 = makeAddr("t0");
        address t1 = makeAddr("t1");
        address t2 = makeAddr("t2");
        address t3 = makeAddr("t3");
        _stake(t0, 9_999e18);
        _stake(t1, 10_000e18);
        _stake(t2, 100_000e18);
        _stake(t3, 1_000_000e18);

        assertEq(staking.ltvBoostOf(t0), 0);
        assertEq(staking.ltvBoostOf(t1), 0);
        assertEq(staking.ltvBoostOf(t2), 200);
        assertEq(staking.ltvBoostOf(t3), 500);

        assertEq(staking.rateDiscountOf(t0), 0);
        assertEq(staking.rateDiscountOf(t1), 0);
        assertEq(staking.rateDiscountOf(t2), 75);
        assertEq(staking.rateDiscountOf(t3), 150);
    }

    // ── Unstake / cooldown / claim ──────────────────────────────────────

    function test_UnstakeStartsCooldownAndDropsTierImmediately() public {
        _stake(alice, 10_000e18);
        assertEq(staking.tierOf(alice), 1);

        vm.prank(alice);
        staking.unstake(10_000e18);

        assertEq(staking.stakedOf(alice), 0);
        assertEq(staking.tierOf(alice), 0);
        assertEq(staking.sharesOf(alice), 0);
        (uint128 cdShares, uint64 unlocksAt) = staking.cooldownOf(alice);
        assertEq(cdShares, 10_000e18);
        assertEq(unlocksAt, uint64(block.timestamp + 7 days));
        assertEq(staking.totalCoolingShares(), 10_000e18);
    }

    function test_SecondUnstakeDuringCooldownReverts() public {
        _stake(alice, 10_000e18);
        vm.startPrank(alice);
        staking.unstake(4_000e18);
        vm.expectRevert(KudanStaking.CooldownActive.selector);
        staking.unstake(1_000e18);
        vm.stopPrank();
    }

    function test_ClaimBeforeSevenDaysReverts() public {
        _stake(alice, 1_000e18);
        vm.startPrank(alice);
        staking.unstake(1_000e18);
        vm.expectRevert(KudanStaking.StillLocked.selector);
        staking.claim();

        vm.warp(block.timestamp + 7 days - 1);
        vm.expectRevert(KudanStaking.StillLocked.selector);
        staking.claim();
        vm.stopPrank();
    }

    function test_ClaimAfterSevenDaysPaysAtCurrentRate() public {
        _stake(alice, 1_000e18);
        vm.prank(alice);
        staking.unstake(1_000e18);

        vm.warp(block.timestamp + 7 days);
        vm.prank(alice);
        staking.claim();

        assertEq(kudan.balanceOf(alice), 1_000e18);
        assertEq(staking.totalShares(), 0);
        assertEq(staking.totalPooled(), 0);
        assertEq(staking.totalCoolingShares(), 0);

        // Cooldown consumed: nothing left to claim.
        vm.prank(alice);
        vm.expectRevert(KudanStaking.NothingToClaim.selector);
        staking.claim();
    }

    // ── Slash ───────────────────────────────────────────────────────────

    function test_SlashOnlyVault() public {
        _stake(alice, 1_000e18);
        vm.prank(alice);
        vm.expectRevert(KudanStaking.NotVault.selector);
        staking.slash(100e18);
        // Even the owner cannot slash.
        vm.prank(timelock);
        vm.expectRevert(KudanStaking.NotVault.selector);
        staking.slash(100e18);
    }

    function test_SlashReducesStakesProRataIncludingCooldowns() public {
        _stake(alice, 1_000e18);
        _stake(bob, 1_000e18);

        // Bob moves half into cooldown; still slashable.
        vm.prank(bob);
        staking.unstake(500e18);

        vm.prank(vault);
        uint256 slashed = staking.slash(200e18); // 10% of the 2_000e18 pool
        assertEq(slashed, 200e18);
        assertEq(kudan.balanceOf(slashReceiver), 200e18);
        assertEq(staking.totalPooled(), 1_800e18);

        // Active stakes shrink pro-rata.
        assertEq(staking.stakedOf(alice), 900e18);
        assertEq(staking.stakedOf(bob), 450e18);

        // Bob's cooldown claim also pays out at the post-slash rate.
        vm.warp(block.timestamp + 7 days);
        vm.prank(bob);
        staking.claim();
        assertEq(kudan.balanceOf(bob), 450e18); // 500 shares * 0.9
    }

    function test_SlashMoreThanPoolLeavesDustFloor() public {
        _stake(alice, 300e18);
        vm.prank(vault);
        uint256 slashed = staking.slash(1_000e18);
        // A POOL_FLOOR dust remainder stays behind while shares exist so
        // the shares/pooled ratio can never divide by zero.
        assertEq(slashed, 300e18 - staking.POOL_FLOOR());
        assertEq(staking.totalPooled(), staking.POOL_FLOOR());
        assertEq(kudan.balanceOf(slashReceiver), slashed);
        // Pool still usable after a max slash.
        _stake(bob, 100e18);
        assertGt(staking.stakedOf(bob), 0);
    }

    function test_SlashZeroReverts() public {
        vm.prank(vault);
        vm.expectRevert(KudanStaking.ZeroAmount.selector);
        staking.slash(0);
    }

    // ── Fees ────────────────────────────────────────────────────────────

    function test_NotifyFeeOnlyVault() public {
        vm.prank(alice);
        vm.expectRevert(KudanStaking.NotVault.selector);
        staking.notifyFee(100e18);
    }

    function test_FeesGoToActiveSharesOnly() public {
        _stake(alice, 1_000e18);
        _stake(bob, 1_000e18);

        // Bob goes fully into cooldown: his shares stop earning.
        vm.prank(bob);
        staking.unstake(1_000e18);

        _notifyFee(90e18);

        assertEq(staking.pendingFees(alice), 90e18);
        assertEq(staking.pendingFees(bob), 0);

        // Bob claiming his cooled-down stake gets KUDAN back but no USDG.
        vm.warp(block.timestamp + 7 days);
        vm.startPrank(bob);
        staking.claim();
        vm.expectRevert(KudanStaking.NothingToClaim.selector);
        staking.claimFees();
        vm.stopPrank();
        assertEq(usdg.balanceOf(bob), 0);
    }

    function test_PendingAndClaimFeesMath() public {
        _stake(alice, 3_000e18);
        _stake(bob, 1_000e18);

        _notifyFee(100e18);
        assertEq(staking.pendingFees(alice), 75e18);
        assertEq(staking.pendingFees(bob), 25e18);

        // Second distribution accrues on top; alice claims all at once.
        _notifyFee(40e18);
        assertEq(staking.pendingFees(alice), 105e18);
        assertEq(staking.pendingFees(bob), 35e18);

        vm.prank(alice);
        staking.claimFees();
        assertEq(usdg.balanceOf(alice), 105e18);
        assertEq(staking.pendingFees(alice), 0);

        vm.prank(bob);
        staking.claimFees();
        assertEq(usdg.balanceOf(bob), 35e18);

        assertEq(usdg.balanceOf(address(staking)), 0);
    }

    function test_ClaimFeesWithNothingReverts() public {
        vm.prank(alice);
        vm.expectRevert(KudanStaking.NothingToClaim.selector);
        staking.claimFees();
    }

    function test_SetVaultOnlyOwner() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        staking.setVault(alice, alice);
    }
}
