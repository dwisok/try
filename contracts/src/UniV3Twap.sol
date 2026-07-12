// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IUniswapV3Pool} from "@uniswap/v3-core/contracts/interfaces/IUniswapV3Pool.sol";
import {TickMath} from "@uniswap/v3-core/contracts/libraries/TickMath.sol";
import {FullMath} from "@uniswap/v3-core/contracts/libraries/FullMath.sol";
import {ITwapSource} from "./interfaces/ITwapSource.sol";

/// @title UniV3Twap — 30-minute KUDAN/USDG TWAP from a Uniswap v3 pool
contract UniV3Twap is ITwapSource {
    uint32 public constant WINDOW = 30 minutes;

    IUniswapV3Pool public immutable pool;
    /// @dev True when KUDAN is token0 of the pool.
    bool public immutable kudanIsToken0;

    error BadPool();

    constructor(IUniswapV3Pool pool_, address kudan, address usdg) {
        address t0 = pool_.token0();
        address t1 = pool_.token1();
        if (!((t0 == kudan && t1 == usdg) || (t0 == usdg && t1 == kudan))) revert BadPool();
        pool = pool_;
        kudanIsToken0 = t0 == kudan;
    }

    /// @inheritdoc ITwapSource
    function kudanPriceUsdg() external view returns (uint256) {
        uint32[] memory secondsAgos = new uint32[](2);
        secondsAgos[0] = WINDOW;
        secondsAgos[1] = 0;
        // slither-disable-next-line unused-return
        (int56[] memory tickCumulatives,) = pool.observe(secondsAgos);
        int56 delta = tickCumulatives[1] - tickCumulatives[0];
        int24 avgTick = int24(delta / int56(uint56(WINDOW)));
        // Round toward negative infinity (matches OracleLibrary).
        if (delta < 0 && (delta % int56(uint56(WINDOW)) != 0)) avgTick--;
        return _quoteAtTick(avgTick);
    }

    /// @dev USDG amount for 1e18 KUDAN at `tick` (OracleLibrary pattern).
    function _quoteAtTick(int24 tick) private view returns (uint256) {
        uint160 sqrtRatioX96 = TickMath.getSqrtRatioAtTick(tick);
        if (sqrtRatioX96 <= type(uint128).max) {
            uint256 ratioX192 = uint256(sqrtRatioX96) * sqrtRatioX96;
            return kudanIsToken0
                ? FullMath.mulDiv(ratioX192, 1e18, 1 << 192)
                : FullMath.mulDiv(1 << 192, 1e18, ratioX192);
        }
        uint256 ratioX128 = FullMath.mulDiv(sqrtRatioX96, sqrtRatioX96, 1 << 64);
        return kudanIsToken0
            ? FullMath.mulDiv(ratioX128, 1e18, 1 << 128)
            : FullMath.mulDiv(1 << 128, 1e18, ratioX128);
    }
}
