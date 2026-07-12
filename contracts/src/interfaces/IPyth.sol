// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Pyth oracle interface (subset of the official SDK).
interface IPyth {
    struct Price {
        int64 price;
        uint64 conf;
        int32 expo;
        uint256 publishTime;
    }

    /// @notice Price no older than `age` seconds, reverts otherwise.
    function getPriceNoOlderThan(bytes32 id, uint256 age) external view returns (Price memory);
}
