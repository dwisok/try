// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IPyth} from "../interfaces/IPyth.sol";

/// @notice Settable Pyth stub for tests / testnet.
contract MockPyth is IPyth {
    mapping(bytes32 => Price) private _prices;

    error StalePythPrice();

    function set(bytes32 id, int64 price, int32 expo) external {
        _prices[id] = Price(price, 0, expo, block.timestamp);
    }

    function setPublishTime(bytes32 id, uint256 publishTime) external {
        _prices[id].publishTime = publishTime;
    }

    function getPriceNoOlderThan(bytes32 id, uint256 age) external view returns (Price memory) {
        Price memory p = _prices[id];
        if (block.timestamp - p.publishTime > age) revert StalePythPrice();
        return p;
    }
}
