// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ITwapSource} from "../interfaces/ITwapSource.sol";

/// @notice Settable TWAP stub for tests / testnet.
contract MockTwap is ITwapSource {
    uint256 public price = 0.5e18; // 0.50 USDG per KUDAN

    function set(uint256 price_) external {
        price = price_;
    }

    function kudanPriceUsdg() external view returns (uint256) {
        return price;
    }
}
