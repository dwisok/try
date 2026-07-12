// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {AggregatorV3Interface} from "./interfaces/AggregatorV3Interface.sol";
import {IPyth} from "./interfaces/IPyth.sol";

/// @title OracleRouter — Chainlink primary, Pyth secondary
/// @notice Per-asset dual-oracle pricing. Reverts on primary staleness or
/// on primary/secondary deviation above the configured threshold.
/// @dev Owner is expected to be a 24h TimelockController: every parameter
/// change therefore sits behind the timelock delay.
contract OracleRouter is Ownable2Step {
    struct FeedConfig {
        AggregatorV3Interface chainlink;
        bytes32 pythId;
        /// @dev Max seconds since the Chainlink update before revert.
        uint64 heartbeat;
        /// @dev Max |chainlink − pyth| / chainlink in bps before revert.
        uint16 maxDeviationBps;
    }

    uint64 public constant DEFAULT_HEARTBEAT = 3600;
    uint16 public constant DEFAULT_MAX_DEVIATION_BPS = 200;
    uint16 public constant MAX_DEVIATION_CAP_BPS = 2000;

    IPyth public immutable pyth;

    mapping(address asset => FeedConfig) public feeds;

    event FeedSet(address indexed asset, address chainlink, bytes32 pythId, uint64 heartbeat, uint16 maxDeviationBps);

    error FeedNotConfigured(address asset);
    error StalePrice(address asset, uint256 updatedAt);
    error InvalidAnswer(address asset);
    error Deviation(address asset, uint256 primary, uint256 secondary);
    error WideConfidence(address asset, uint64 conf);
    error BadParams();

    constructor(address timelock, IPyth pyth_) Ownable(timelock) {
        pyth = pyth_;
    }

    /// @notice Configure (or update) an asset feed. Timelocked via owner.
    function setFeed(address asset, AggregatorV3Interface chainlink, bytes32 pythId, uint64 heartbeat, uint16 maxDeviationBps)
        external
        onlyOwner
    {
        if (address(chainlink) == address(0) || asset == address(0)) revert BadParams();
        if (maxDeviationBps == 0 || maxDeviationBps > MAX_DEVIATION_CAP_BPS) revert BadParams();
        if (heartbeat == 0) heartbeat = DEFAULT_HEARTBEAT;
        feeds[asset] = FeedConfig(chainlink, pythId, heartbeat, maxDeviationBps);
        emit FeedSet(asset, address(chainlink), pythId, heartbeat, maxDeviationBps);
    }

    /// @notice USD price of 1e18 units of `asset`, 1e18 fixed point.
    function price(address asset) external view returns (uint256) {
        FeedConfig memory cfg = feeds[asset];
        if (address(cfg.chainlink) == address(0)) revert FeedNotConfigured(asset);

        // slither-disable-next-line unused-return
        (, int256 answer,, uint256 updatedAt,) = cfg.chainlink.latestRoundData();
        if (answer <= 0) revert InvalidAnswer(asset);
        if (block.timestamp - updatedAt > cfg.heartbeat) revert StalePrice(asset, updatedAt);
        uint256 primary = _scale(uint256(answer), cfg.chainlink.decimals());

        if (cfg.pythId != bytes32(0)) {
            // Confidence IS checked right below (WideConfidence); the
            // detector does not recognize the pattern.
            // slither-disable-next-line pyth-unchecked-confidence
            IPyth.Price memory p = pyth.getPriceNoOlderThan(cfg.pythId, cfg.heartbeat);
            if (p.price <= 0) revert InvalidAnswer(asset);
            // A confidence interval wider than the deviation threshold is
            // as unusable as an outright divergence.
            if (uint256(p.conf) * 10_000 > uint256(uint64(p.price)) * cfg.maxDeviationBps) {
                revert WideConfidence(asset, p.conf);
            }
            uint256 secondary = _scalePyth(uint64(p.price), p.expo);
            uint256 diff = primary > secondary ? primary - secondary : secondary - primary;
            if (diff * 10_000 > primary * cfg.maxDeviationBps) {
                revert Deviation(asset, primary, secondary);
            }
        }
        return primary;
    }

    function _scale(uint256 answer, uint8 decimals_) private pure returns (uint256) {
        if (decimals_ <= 18) return answer * 10 ** (18 - decimals_);
        return answer / 10 ** (decimals_ - 18);
    }

    function _scalePyth(uint64 answer, int32 expo) private pure returns (uint256) {
        // Pyth expo is typically negative (e.g. -8 → 8 implied decimals).
        if (expo <= 0) {
            uint256 dec = uint256(uint32(-expo));
            if (dec <= 18) return uint256(answer) * 10 ** (18 - dec);
            return uint256(answer) / 10 ** (dec - 18);
        }
        return uint256(answer) * 10 ** (18 + uint256(uint32(expo)));
    }
}
