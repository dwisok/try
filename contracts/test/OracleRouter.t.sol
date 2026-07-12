// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {OracleRouter} from "../src/OracleRouter.sol";
import {AggregatorV3Interface} from "../src/interfaces/AggregatorV3Interface.sol";
import {IPyth} from "../src/interfaces/IPyth.sol";
import {MockAggregator} from "../src/mocks/MockAggregator.sol";
import {MockPyth} from "../src/mocks/MockPyth.sol";

contract OracleRouterTest is Test {
    uint64 internal constant HEARTBEAT = 3600;
    uint16 internal constant MAX_DEV_BPS = 200; // 2%
    bytes32 internal constant PYTH_ID = keccak256("AAPL/USD");

    OracleRouter internal router;
    MockAggregator internal chainlink;
    MockPyth internal pyth;
    address internal timelock;
    address internal asset;

    function setUp() public {
        vm.warp(1_768_230_000); // deterministic base timestamp
        timelock = makeAddr("timelock");
        asset = makeAddr("asset");
        pyth = new MockPyth();
        chainlink = new MockAggregator(8, 100e8); // $100, 8 decimals
        router = new OracleRouter(timelock, IPyth(address(pyth)));

        vm.prank(timelock);
        router.setFeed(asset, AggregatorV3Interface(address(chainlink)), PYTH_ID, HEARTBEAT, MAX_DEV_BPS);
        pyth.set(PYTH_ID, 100e8, -8);
    }

    // ── Scaling ─────────────────────────────────────────────────────────

    function test_Scales8DecimalChainlinkTo1e18() public view {
        assertEq(router.price(asset), 100e18);
    }

    function test_ScalesNonRoundAnswer() public {
        chainlink.set(1234_56789012); // $1234.56789012 with 8 decimals
        pyth.set(PYTH_ID, 1234_56789012, -8);
        assertEq(router.price(asset), 1234.56789012e18);
    }

    function test_PythExpoMinus8Scaling() public {
        // Same price on both legs via expo -8: passes deviation and returns primary.
        chainlink.set(250e8);
        pyth.set(PYTH_ID, 250e8, -8);
        assertEq(router.price(asset), 250e18);
    }

    function test_PythExpoMinus5Scaling() public {
        // 100.00000 with expo -5 == 100e18 after scaling; matches primary exactly,
        // so any secondary-scaling bug would trip the 2% deviation gate.
        pyth.set(PYTH_ID, 100_00000, -5);
        assertEq(router.price(asset), 100e18);
    }

    // ── Staleness / invalid answers ─────────────────────────────────────

    function test_RevertsOnStalePrimary() public {
        uint256 setAt = block.timestamp;
        pyth.set(PYTH_ID, 100e8, -8);
        vm.warp(setAt + HEARTBEAT + 1);
        vm.expectRevert(abi.encodeWithSelector(OracleRouter.StalePrice.selector, asset, setAt));
        router.price(asset);
    }

    function test_FreshAtExactHeartbeatBoundary() public {
        pyth.set(PYTH_ID, 100e8, -8);
        vm.warp(block.timestamp + HEARTBEAT); // exactly heartbeat old: not stale
        // MockPyth also tolerates exactly-heartbeat age.
        assertEq(router.price(asset), 100e18);
    }

    function test_RevertsOnZeroAnswer() public {
        chainlink.set(0);
        vm.expectRevert(abi.encodeWithSelector(OracleRouter.InvalidAnswer.selector, asset));
        router.price(asset);
    }

    function test_RevertsOnNegativeAnswer() public {
        chainlink.set(-1e8);
        vm.expectRevert(abi.encodeWithSelector(OracleRouter.InvalidAnswer.selector, asset));
        router.price(asset);
    }

    function test_RevertsOnNonPositivePythPrice() public {
        pyth.set(PYTH_ID, 0, -8);
        vm.expectRevert(abi.encodeWithSelector(OracleRouter.InvalidAnswer.selector, asset));
        router.price(asset);
    }

    // ── Deviation ───────────────────────────────────────────────────────

    function test_RevertsWhenPythDivergesAboveMax() public {
        // primary = 100e18, threshold 2% → diff strictly greater than 2e18 reverts.
        pyth.set(PYTH_ID, 97_99000000, -8); // secondary 97.99 → diff 2.01%
        vm.expectRevert(
            abi.encodeWithSelector(OracleRouter.Deviation.selector, asset, 100e18, 97.99e18)
        );
        router.price(asset);
    }

    function test_RevertsWhenPythDivergesAboveMaxUpside() public {
        pyth.set(PYTH_ID, 102_01000000, -8); // +2.01%
        vm.expectRevert(
            abi.encodeWithSelector(OracleRouter.Deviation.selector, asset, 100e18, 102.01e18)
        );
        router.price(asset);
    }

    function test_PassesJustBelowDeviationThreshold() public {
        pyth.set(PYTH_ID, 98_01000000, -8); // -1.99%
        assertEq(router.price(asset), 100e18);
    }

    function test_PassesAtExactDeviationThreshold() public {
        pyth.set(PYTH_ID, 98e8, -8); // exactly -2.00%: strict > means no revert
        assertEq(router.price(asset), 100e18);
    }

    // ── pythId == 0 skips secondary ─────────────────────────────────────

    function test_ZeroPythIdSkipsSecondaryCheck() public {
        address asset2 = makeAddr("asset2");
        MockAggregator cl2 = new MockAggregator(8, 42e8);
        vm.prank(timelock);
        router.setFeed(asset2, AggregatorV3Interface(address(cl2)), bytes32(0), HEARTBEAT, MAX_DEV_BPS);
        // Nothing configured in MockPyth for bytes32(0); a secondary call would revert
        // with StalePythPrice, so success proves the secondary leg was skipped.
        assertEq(router.price(asset2), 42e18);
    }

    // ── setFeed admin / validation ──────────────────────────────────────

    function test_SetFeedRevertsForNonOwner() public {
        address rando = makeAddr("rando");
        vm.prank(rando);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, rando));
        router.setFeed(asset, AggregatorV3Interface(address(chainlink)), PYTH_ID, HEARTBEAT, MAX_DEV_BPS);
    }

    function test_SetFeedRevertsOnZeroChainlink() public {
        vm.prank(timelock);
        vm.expectRevert(OracleRouter.BadParams.selector);
        router.setFeed(asset, AggregatorV3Interface(address(0)), PYTH_ID, HEARTBEAT, MAX_DEV_BPS);
    }

    function test_SetFeedRevertsOnZeroAsset() public {
        vm.prank(timelock);
        vm.expectRevert(OracleRouter.BadParams.selector);
        router.setFeed(address(0), AggregatorV3Interface(address(chainlink)), PYTH_ID, HEARTBEAT, MAX_DEV_BPS);
    }

    function test_SetFeedRevertsOnZeroDeviation() public {
        vm.prank(timelock);
        vm.expectRevert(OracleRouter.BadParams.selector);
        router.setFeed(asset, AggregatorV3Interface(address(chainlink)), PYTH_ID, HEARTBEAT, 0);
    }

    function test_SetFeedRevertsAboveDeviationCap() public {
        vm.prank(timelock);
        vm.expectRevert(OracleRouter.BadParams.selector);
        router.setFeed(asset, AggregatorV3Interface(address(chainlink)), PYTH_ID, HEARTBEAT, 2001);
    }

    function test_SetFeedZeroHeartbeatFallsBackToDefault() public {
        vm.prank(timelock);
        router.setFeed(asset, AggregatorV3Interface(address(chainlink)), PYTH_ID, 0, MAX_DEV_BPS);
        (,, uint64 heartbeat,) = router.feeds(asset);
        assertEq(heartbeat, router.DEFAULT_HEARTBEAT());
    }

    function test_RevertsWhenFeedNotConfigured() public {
        address unknown = makeAddr("unknown");
        vm.expectRevert(abi.encodeWithSelector(OracleRouter.FeedNotConfigured.selector, unknown));
        router.price(unknown);
    }

    // ── Extra scaling branches ──────────────────────────────────────────

    function test_ScalesChainlinkAbove18Decimals() public {
        MockAggregator hi = new MockAggregator(20, 100e20); // $100, 20 dec
        address a2 = makeAddr("asset20");
        vm.prank(timelock);
        router.setFeed(a2, AggregatorV3Interface(address(hi)), bytes32(0), HEARTBEAT, MAX_DEV_BPS);
        assertEq(router.price(a2), 100e18);
    }

    function test_ScalesPythPositiveExpo() public {
        // Pyth price 100 with expo +1 = $1000; set Chainlink to match.
        chainlink.set(1000e8);
        pyth.set(PYTH_ID, 100, 1);
        assertEq(router.price(asset), 1000e18);
    }

    function test_ScalesPythAbove18Decimals() public {
        // Pyth 9e18 with expo −19 = $0.90; Chainlink at $0.90 to match.
        chainlink.set(0.9e8);
        pyth.set(PYTH_ID, 9e18, -19);
        assertEq(router.price(asset), 0.9e18);
    }
}
