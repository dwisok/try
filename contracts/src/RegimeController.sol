// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title RegimeController — market-hours risk regimes
/// @notice The weekly trading schedule is stored as plain UTC offsets. The
/// owner (a 24h TimelockController) re-points the offsets twice a year for
/// US DST — there is deliberately no on-chain DST math.
/// Per-asset EARNINGS windows can be armed and expire automatically.
contract RegimeController is Ownable2Step {
    enum Regime {
        OPEN,
        AFTER_HOURS,
        WEEKEND,
        EARNINGS
    }

    struct EarningsWindow {
        uint64 start;
        uint64 end;
    }

    /// @dev Seconds after 00:00 UTC when the market opens (e.g. 14:30 UTC
    /// in winter = 52200, 13:30 UTC in summer = 48600).
    uint32 public openOffsetSec;
    /// @dev Seconds after 00:00 UTC when the market closes.
    uint32 public closeOffsetSec;

    /// @dev LTV schedule per regime, bps.
    mapping(Regime => uint16) public regimeLtvBps;

    mapping(address asset => EarningsWindow) public earningsWindows;

    event ScheduleSet(uint32 openOffsetSec, uint32 closeOffsetSec);
    event RegimeLtvSet(Regime regime, uint16 ltvBps);
    event EarningsArmed(address indexed asset, uint64 start, uint64 end);
    event EarningsDisarmed(address indexed asset);
    event RegimeChanged(address indexed asset, Regime regime);

    error BadWindow();

    uint256 private constant DAY = 86_400;
    uint256 private constant WEEK = 7 * DAY;

    constructor(address timelock, uint32 openOffsetSec_, uint32 closeOffsetSec_) Ownable(timelock) {
        if (openOffsetSec_ >= closeOffsetSec_ || closeOffsetSec_ > DAY) revert BadWindow();
        openOffsetSec = openOffsetSec_;
        closeOffsetSec = closeOffsetSec_;
        regimeLtvBps[Regime.OPEN] = 6500;
        regimeLtvBps[Regime.AFTER_HOURS] = 5500;
        regimeLtvBps[Regime.WEEKEND] = 4500;
        regimeLtvBps[Regime.EARNINGS] = 4000;
        emit ScheduleSet(openOffsetSec_, closeOffsetSec_);
    }

    /// @notice DST adjustment (twice a year), behind the timelock.
    function setSchedule(uint32 openOffsetSec_, uint32 closeOffsetSec_) external onlyOwner {
        if (openOffsetSec_ >= closeOffsetSec_ || closeOffsetSec_ > DAY) revert BadWindow();
        openOffsetSec = openOffsetSec_;
        closeOffsetSec = closeOffsetSec_;
        emit ScheduleSet(openOffsetSec_, closeOffsetSec_);
        emit RegimeChanged(address(0), _scheduleRegime(block.timestamp));
    }

    function setRegimeLtv(Regime regime, uint16 ltvBps) external onlyOwner {
        if (ltvBps == 0 || ltvBps > 8000) revert BadWindow();
        regimeLtvBps[regime] = ltvBps;
        emit RegimeLtvSet(regime, ltvBps);
    }

    /// @notice Arm an earnings window for `asset`. Expires automatically at
    /// `end` — no disarm transaction needed.
    function armEarnings(address asset, uint64 start, uint64 end) external onlyOwner {
        if (start == 0 || start >= end || end <= block.timestamp) revert BadWindow();
        earningsWindows[asset] = EarningsWindow(start, end);
        emit EarningsArmed(asset, start, end);
        if (block.timestamp >= start) emit RegimeChanged(asset, Regime.EARNINGS);
    }

    function disarmEarnings(address asset) external onlyOwner {
        delete earningsWindows[asset];
        emit EarningsDisarmed(asset);
        emit RegimeChanged(asset, _scheduleRegime(block.timestamp));
    }

    /// @notice Current regime for `asset` (earnings override included).
    function currentRegime(address asset) public view returns (Regime) {
        EarningsWindow memory w = earningsWindows[asset];
        if (w.start != 0 && block.timestamp >= w.start && block.timestamp < w.end) {
            return Regime.EARNINGS;
        }
        return _scheduleRegime(block.timestamp);
    }

    /// @notice Regime-schedule LTV (bps) for `asset` right now.
    function currentLtvBps(address asset) external view returns (uint16) {
        return regimeLtvBps[currentRegime(asset)];
    }

    /// @dev Unix epoch (1970-01-01) was a Thursday, so (epochDay + 4) % 7
    /// yields 0 = Sunday … 6 = Saturday.
    function _scheduleRegime(uint256 ts) private view returns (Regime) {
        // Calendar arithmetic, not randomness.
        // slither-disable-next-line weak-prng
        uint256 dayIndex = (ts / DAY + 4) % 7; // 0 = Sunday
        // Exact weekday indices, not a balance comparison.
        // slither-disable-next-line incorrect-equality
        if (dayIndex == 0 || dayIndex == 6) return Regime.WEEKEND;
        // slither-disable-next-line weak-prng
        uint256 tod = ts % DAY;
        if (tod >= openOffsetSec && tod < closeOffsetSec) return Regime.OPEN;
        return Regime.AFTER_HOURS;
    }
}
