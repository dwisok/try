// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Source of the $KUDAN/USDG time-weighted average price.
/// Production implementation is `UniV3Twap` (Uniswap v3, 30-min window).
interface ITwapSource {
    /// @return price USDG per 1e18 KUDAN, 1e18 fixed point.
    function kudanPriceUsdg() external view returns (uint256 price);
}
