// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @title KUDAN 九段 protocol token
/// @notice Fixed supply of 1B minted to the deployer. No mint function.
contract KudanToken is ERC20Permit {
    uint256 public constant TOTAL_SUPPLY = 1_000_000_000e18;

    constructor() ERC20("Kudan", "KUDAN") ERC20Permit("Kudan") {
        _mint(msg.sender, TOTAL_SUPPLY);
    }
}
