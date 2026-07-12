// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {UniV3Twap} from "../src/UniV3Twap.sol";
import {IUniswapV3Pool} from "@uniswap/v3-core/contracts/interfaces/IUniswapV3Pool.sol";

/// @dev Minimal pool stub: token order + a linear tick history so the
/// 30-min observe() delta yields a chosen average tick.
contract MockPool {
    address public token0;
    address public token1;
    int56 public tickCumulativeNow;
    int56 public tickCumulative30mAgo;

    constructor(address t0, address t1) {
        token0 = t0;
        token1 = t1;
    }

    function setAvgTick(int56 avgTick) external {
        tickCumulative30mAgo = 0;
        tickCumulativeNow = avgTick * 1800;
    }

    function observe(uint32[] calldata secondsAgos)
        external
        view
        returns (int56[] memory tickCumulatives, uint160[] memory liq)
    {
        tickCumulatives = new int56[](secondsAgos.length);
        liq = new uint160[](secondsAgos.length);
        for (uint256 i = 0; i < secondsAgos.length; i++) {
            tickCumulatives[i] = secondsAgos[i] == 0 ? tickCumulativeNow : tickCumulative30mAgo;
        }
    }
}

contract UniV3TwapTest is Test {
    address kudan = makeAddr("kudan");
    address usdg = makeAddr("usdg");

    function _twap(address t0, address t1) internal returns (UniV3Twap twap, MockPool pool) {
        pool = new MockPool(t0, t1);
        twap = new UniV3Twap(IUniswapV3Pool(address(pool)), kudan, usdg);
    }

    function test_RevertsOnWrongPool() public {
        MockPool pool = new MockPool(makeAddr("other"), usdg);
        vm.expectRevert(UniV3Twap.BadPool.selector);
        new UniV3Twap(IUniswapV3Pool(address(pool)), kudan, usdg);
    }

    function test_TickZeroIsParity() public {
        (UniV3Twap twap, MockPool pool) = _twap(kudan, usdg);
        pool.setAvgTick(0);
        assertEq(twap.kudanPriceUsdg(), 1e18);
    }

    /// @dev tick −6932 ≈ price 0.5 (1.0001^-6932). KUDAN as token0.
    function test_HalfDollarTick() public {
        (UniV3Twap twap, MockPool pool) = _twap(kudan, usdg);
        pool.setAvgTick(-6932);
        assertApproxEqRel(twap.kudanPriceUsdg(), 0.5e18, 0.001e18);
    }

    /// @dev Inverted pool (USDG token0): tick +6932 → KUDAN at 0.5 USDG.
    function test_InvertedPoolOrder() public {
        (UniV3Twap twap, MockPool pool) = _twap(usdg, kudan);
        pool.setAvgTick(6932);
        assertApproxEqRel(twap.kudanPriceUsdg(), 0.5e18, 0.001e18);
    }

    /// @dev Negative delta not divisible by the window rounds toward -inf.
    function test_NegativeTickRounding() public {
        (UniV3Twap twap, MockPool pool) = _twap(kudan, usdg);
        pool.setAvgTick(-1);
        uint256 pMinus1 = twap.kudanPriceUsdg();
        assertLt(pMinus1, 1e18);
    }
}
