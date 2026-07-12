// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {RegimeController} from "../src/RegimeController.sol";

contract RegimeControllerTest is Test {
    uint32 internal constant OPEN_OFFSET = 52_200; // 14:30 UTC
    uint32 internal constant CLOSE_OFFSET = 75_600; // 21:00 UTC

    // Independently verified: dayIndex = (ts/86400 + 4) % 7, 0 = Sunday.
    uint256 internal constant MON_MIDNIGHT = 1_768_176_000; // 2026-01-12 00:00 UTC, Monday (dayIndex 1)
    uint256 internal constant MON_1500 = 1_768_230_000; // 2026-01-12 15:00 UTC, Monday
    uint256 internal constant SAT_NOON = 1_768_046_400; // 2026-01-10 12:00 UTC, Saturday (dayIndex 6)
    uint256 internal constant SUN_MIDNIGHT = 1_768_089_600; // 2026-01-11 00:00 UTC, Sunday (dayIndex 0)
    uint256 internal constant FRI_MIDNIGHT = 1_768_521_600; // 2026-01-16 00:00 UTC, Friday (dayIndex 5)

    RegimeController internal ctrl;
    address internal timelock;
    address internal aapl;

    function setUp() public {
        timelock = makeAddr("timelock");
        aapl = makeAddr("AAPL");
        ctrl = new RegimeController(timelock, OPEN_OFFSET, CLOSE_OFFSET);
    }

    // ── Weekly schedule ─────────────────────────────────────────────────

    function test_MondayDuringHoursIsOpen() public {
        vm.warp(MON_1500);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.OPEN));
    }

    function test_MondayBeforeOpenIsAfterHours() public {
        vm.warp(MON_MIDNIGHT + 9 * 3600); // 09:00 UTC, before 14:30 open
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.AFTER_HOURS));
    }

    function test_MondayAfterCloseIsAfterHours() public {
        vm.warp(MON_MIDNIGHT + 22 * 3600); // 22:00 UTC, after 21:00 close
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.AFTER_HOURS));
    }

    function test_SaturdayIsWeekend() public {
        vm.warp(SAT_NOON);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.WEEKEND));
    }

    function test_SaturdayDuringMarketHoursStillWeekend() public {
        vm.warp(SAT_NOON + 3 * 3600); // Sat 15:00 UTC, inside the weekday window
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.WEEKEND));
    }

    function test_SundayIsWeekend() public {
        vm.warp(SUN_MIDNIGHT + 15 * 3600); // Sun 15:00 UTC
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.WEEKEND));
    }

    function test_FridayDuringHoursIsOpen() public {
        vm.warp(FRI_MIDNIGHT + OPEN_OFFSET + 1);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.OPEN));
    }

    // ── Boundary edges ──────────────────────────────────────────────────

    function test_OpenMinuteInclusive() public {
        vm.warp(MON_MIDNIGHT + OPEN_OFFSET); // exactly 14:30:00
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.OPEN));
    }

    function test_OneSecondBeforeOpenIsAfterHours() public {
        vm.warp(MON_MIDNIGHT + OPEN_OFFSET - 1);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.AFTER_HOURS));
    }

    function test_CloseMinuteExclusive() public {
        vm.warp(MON_MIDNIGHT + CLOSE_OFFSET); // exactly 21:00:00 → closed
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.AFTER_HOURS));
    }

    function test_OneSecondBeforeCloseIsOpen() public {
        vm.warp(MON_MIDNIGHT + CLOSE_OFFSET - 1);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.OPEN));
    }

    function test_MondayMidnightIsAfterHoursNotWeekend() public {
        vm.warp(MON_MIDNIGHT);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.AFTER_HOURS));
    }

    function test_SundayLastSecondIsWeekend() public {
        vm.warp(MON_MIDNIGHT - 1); // Sun 23:59:59
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.WEEKEND));
    }

    // ── Earnings override ───────────────────────────────────────────────

    function test_EarningsOverridesOnlyInsideWindowAndAutoExpires() public {
        uint64 start = uint64(MON_MIDNIGHT + OPEN_OFFSET);
        uint64 end = uint64(MON_MIDNIGHT + CLOSE_OFFSET);

        vm.warp(MON_MIDNIGHT);
        vm.prank(timelock);
        ctrl.armEarnings(aapl, start, end);

        // Before start: normal schedule.
        vm.warp(start - 1);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.AFTER_HOURS));

        // Start inclusive.
        vm.warp(start);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.EARNINGS));

        // Inside window, only for the armed asset.
        vm.warp(start + 3600);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.EARNINGS));
        address other = makeAddr("TSLA");
        assertEq(uint8(ctrl.currentRegime(other)), uint8(RegimeController.Regime.OPEN));

        // End exclusive: auto-expires with no transaction.
        vm.warp(end - 1);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.EARNINGS));
        vm.warp(end);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.AFTER_HOURS));
    }

    function test_DisarmEarnings() public {
        uint64 start = uint64(MON_MIDNIGHT);
        uint64 end = uint64(MON_MIDNIGHT + 2 days);

        vm.warp(MON_MIDNIGHT);
        vm.prank(timelock);
        ctrl.armEarnings(aapl, start, end);
        vm.warp(MON_1500);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.EARNINGS));

        vm.prank(timelock);
        ctrl.disarmEarnings(aapl);
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.OPEN));
        (uint64 s, uint64 e) = ctrl.earningsWindows(aapl);
        assertEq(s, 0);
        assertEq(e, 0);
    }

    function test_ArmEarningsValidation() public {
        vm.warp(MON_MIDNIGHT);
        vm.startPrank(timelock);
        vm.expectRevert(RegimeController.BadWindow.selector);
        ctrl.armEarnings(aapl, uint64(MON_MIDNIGHT + 100), uint64(MON_MIDNIGHT + 100)); // start >= end
        vm.expectRevert(RegimeController.BadWindow.selector);
        ctrl.armEarnings(aapl, uint64(MON_MIDNIGHT - 200), uint64(MON_MIDNIGHT)); // end <= now
        vm.stopPrank();
    }

    function test_ArmEarningsOnlyOwner() public {
        address rando = makeAddr("rando");
        vm.warp(MON_MIDNIGHT);
        vm.prank(rando);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, rando));
        ctrl.armEarnings(aapl, uint64(MON_MIDNIGHT + 1), uint64(MON_MIDNIGHT + 2));
    }

    // ── Schedule admin ──────────────────────────────────────────────────

    function test_SetScheduleOnlyOwner() public {
        address rando = makeAddr("rando");
        vm.prank(rando);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, rando));
        ctrl.setSchedule(48_600, 72_000);
    }

    function test_SetScheduleUpdatesRegime() public {
        // DST: summer schedule 13:30–20:00 UTC.
        vm.prank(timelock);
        ctrl.setSchedule(48_600, 72_000);
        assertEq(ctrl.openOffsetSec(), 48_600);
        assertEq(ctrl.closeOffsetSec(), 72_000);

        vm.warp(MON_MIDNIGHT + 49_000); // 13:36 UTC — open under summer schedule only
        assertEq(uint8(ctrl.currentRegime(aapl)), uint8(RegimeController.Regime.OPEN));
    }

    function test_SetScheduleBadWindowValidation() public {
        vm.startPrank(timelock);
        vm.expectRevert(RegimeController.BadWindow.selector);
        ctrl.setSchedule(75_600, 52_200); // open > close
        vm.expectRevert(RegimeController.BadWindow.selector);
        ctrl.setSchedule(52_200, 52_200); // open == close
        vm.expectRevert(RegimeController.BadWindow.selector);
        ctrl.setSchedule(52_200, 86_401); // close past end of day
        vm.stopPrank();
    }

    function test_ConstructorValidation() public {
        vm.expectRevert(RegimeController.BadWindow.selector);
        new RegimeController(timelock, 75_600, 52_200);
        vm.expectRevert(RegimeController.BadWindow.selector);
        new RegimeController(timelock, 52_200, 52_200);
        vm.expectRevert(RegimeController.BadWindow.selector);
        new RegimeController(timelock, 0, 86_401);
        // close == 86400 is allowed.
        new RegimeController(timelock, 0, 86_400);
    }

    // ── LTV per regime ──────────────────────────────────────────────────

    function test_CurrentLtvBpsPerRegime() public {
        vm.warp(MON_1500);
        assertEq(ctrl.currentLtvBps(aapl), 6500); // OPEN

        vm.warp(MON_MIDNIGHT + 9 * 3600);
        assertEq(ctrl.currentLtvBps(aapl), 5500); // AFTER_HOURS

        vm.warp(SAT_NOON);
        assertEq(ctrl.currentLtvBps(aapl), 4500); // WEEKEND

        vm.warp(MON_MIDNIGHT);
        vm.prank(timelock);
        ctrl.armEarnings(aapl, uint64(MON_MIDNIGHT), uint64(MON_MIDNIGHT + 1 days));
        vm.warp(MON_1500);
        assertEq(ctrl.currentLtvBps(aapl), 4000); // EARNINGS
    }

    function test_SetRegimeLtv() public {
        vm.prank(timelock);
        ctrl.setRegimeLtv(RegimeController.Regime.OPEN, 7000);
        vm.warp(MON_1500);
        assertEq(ctrl.currentLtvBps(aapl), 7000);

        vm.startPrank(timelock);
        vm.expectRevert(RegimeController.BadWindow.selector);
        ctrl.setRegimeLtv(RegimeController.Regime.OPEN, 0);
        vm.expectRevert(RegimeController.BadWindow.selector);
        ctrl.setRegimeLtv(RegimeController.Regime.OPEN, 8001);
        vm.stopPrank();
    }
}
