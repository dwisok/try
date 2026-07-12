// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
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

/// @notice Shared fixture: full protocol deployment with mock feeds,
/// warped to a known OPEN instant (Mon 2026-01-12 15:00 UTC, EST winter
/// schedule 14:30–21:00 UTC).
abstract contract VaultBase is Test {
    uint256 internal constant OPEN_TS = 1_768_230_000; // Mon 2026-01-12 15:00 UTC
    uint32 internal constant OPEN_OFFSET = 52_200; // 14:30 UTC
    uint32 internal constant CLOSE_OFFSET = 75_600; // 21:00 UTC

    KudanToken internal kudan;
    MockERC20 internal usdg;
    MockERC20 internal xnvda;
    MockERC20 internal xmstr;
    MockAggregator internal nvdaFeed;
    MockAggregator internal mstrFeed;
    MockPyth internal pyth;
    MockTwap internal twap;
    OracleRouter internal oracle;
    RegimeController internal regime;
    KudanStaking internal staking;
    KudanVault internal vault;

    address internal buyback = makeAddr("buyback");
    address internal lp = makeAddr("lp");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal keeper = makeAddr("keeper");

    function setUp() public virtual {
        vm.warp(OPEN_TS);

        kudan = new KudanToken();
        usdg = new MockERC20("Global Dollar", "USDG", 18);
        xnvda = new MockERC20("NVIDIA xStock", "xNVDA", 18);
        xmstr = new MockERC20("Strategy xStock", "xMSTR", 18);

        pyth = new MockPyth();
        twap = new MockTwap();
        oracle = new OracleRouter(address(this), pyth);
        regime = new RegimeController(address(this), OPEN_OFFSET, CLOSE_OFFSET);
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

        nvdaFeed = new MockAggregator(8, 184.62e8);
        mstrFeed = new MockAggregator(8, 415.75e8);
        oracle.setFeed(address(xnvda), nvdaFeed, bytes32(0), 3600, 200);
        oracle.setFeed(address(xmstr), mstrFeed, bytes32(0), 3600, 200);

        vault.addMarket(address(xnvda), 10_000, uint128(1_000_000e18));
        vault.addMarket(address(xmstr), 7_500, uint128(1_000_000e18));

        // LP supplies 1M USDG.
        usdg.mint(lp, 1_000_000e18);
        vm.startPrank(lp);
        usdg.approve(address(vault), type(uint256).max);
        vault.deposit(1_000_000e18, lp);
        vm.stopPrank();

        // Alice holds collateral + USDG/KUDAN for repayments.
        xnvda.mint(alice, 1_000e18);
        xmstr.mint(alice, 1_000e18);
        usdg.mint(alice, 100_000e18);
        kudan.transfer(alice, 2_000_000e18);
        vm.startPrank(alice);
        xnvda.approve(address(vault), type(uint256).max);
        xmstr.approve(address(vault), type(uint256).max);
        usdg.approve(address(vault), type(uint256).max);
        kudan.approve(address(vault), type(uint256).max);
        kudan.approve(address(staking), type(uint256).max);
        vm.stopPrank();

        usdg.mint(keeper, 1_000_000e18);
        vm.prank(keeper);
        usdg.approve(address(vault), type(uint256).max);
    }

    function _depositNvda(address user, uint256 units) internal {
        vm.prank(user);
        vault.depositCollateral(address(xnvda), units);
    }

    function _refreshFeeds() internal {
        nvdaFeed.set(nvdaFeed.answer());
        mstrFeed.set(mstrFeed.answer());
    }
}
