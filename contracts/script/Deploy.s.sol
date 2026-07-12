// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {KudanToken} from "../src/KudanToken.sol";
import {KudanVault} from "../src/KudanVault.sol";
import {KudanStaking} from "../src/KudanStaking.sol";
import {OracleRouter} from "../src/OracleRouter.sol";
import {RegimeController} from "../src/RegimeController.sol";
import {UniV3Twap} from "../src/UniV3Twap.sol";
import {IPyth} from "../src/interfaces/IPyth.sol";
import {IUniswapV3Pool} from "@uniswap/v3-core/contracts/interfaces/IUniswapV3Pool.sol";

/// @notice Production deploy for Robinhood Chain (Arbitrum Orbit EVM).
///
/// Env:
///   PRIVATE_KEY          deployer key
///   USDG_ADDRESS         canonical USDG on Robinhood Chain
///   PYTH_ADDRESS         Pyth contract
///   KUDAN_USDG_POOL      Uniswap v3 KUDAN/USDG pool (30-min TWAP source)
///   TIMELOCK_PROPOSER    multisig that proposes/executes timelock ops
///   GUARDIAN             pause guardian
///   BUYBACK_ACCUMULATOR  fee/buyback sink
///   OPEN_OFFSET_SEC      market open, seconds after 00:00 UTC (52200 EST)
///   CLOSE_OFFSET_SEC     market close (75600 EST)
///
/// Everything is deployed with the deployer as interim owner, configured,
/// then ownership is transferred to a fresh 24h TimelockController. The
/// pending `acceptOwnership()` calls are scheduled in the timelock; the
/// proposer executes them after the delay (see contracts/README.md).
contract Deploy is Script {
    uint256 public constant TIMELOCK_DELAY = 24 hours;

    struct Deployed {
        TimelockController timelock;
        KudanToken kudan;
        OracleRouter oracle;
        RegimeController regime;
        KudanStaking staking;
        UniV3Twap twap;
        KudanVault vault;
    }

    function run() external {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);
        address usdg = vm.envAddress("USDG_ADDRESS");
        Deployed memory d;

        vm.startBroadcast(pk);

        address[] memory proposers = new address[](1);
        proposers[0] = vm.envAddress("TIMELOCK_PROPOSER");
        d.timelock = new TimelockController(TIMELOCK_DELAY, proposers, proposers, address(0));

        d.kudan = new KudanToken();
        d.oracle = new OracleRouter(deployer, IPyth(vm.envAddress("PYTH_ADDRESS")));
        d.regime = new RegimeController(
            deployer,
            uint32(vm.envOr("OPEN_OFFSET_SEC", uint256(52_200))),
            uint32(vm.envOr("CLOSE_OFFSET_SEC", uint256(75_600)))
        );
        d.staking = new KudanStaking(deployer, IERC20(address(d.kudan)), IERC20(usdg));
        d.twap = new UniV3Twap(
            IUniswapV3Pool(vm.envAddress("KUDAN_USDG_POOL")), address(d.kudan), usdg
        );
        d.vault = new KudanVault(
            deployer,
            IERC20(usdg),
            IERC20(address(d.kudan)),
            d.oracle,
            d.regime,
            d.staking,
            d.twap,
            vm.envAddress("BUYBACK_ACCUMULATOR")
        );

        // Wiring while the deployer still owns the periphery.
        d.staking.setVault(address(d.vault), vm.envAddress("BUYBACK_ACCUMULATOR"));
        d.vault.setGuardian(vm.envAddress("GUARDIAN"));
        // NOTE: markets and price feeds are added post-deploy through the
        // timelock (LayerZero OFT-wrapped xStocks must exist first).

        // Hand everything to the 24h timelock (two-step: schedule accepts).
        d.oracle.transferOwnership(address(d.timelock));
        d.regime.transferOwnership(address(d.timelock));
        d.staking.transferOwnership(address(d.timelock));
        d.vault.transferOwnership(address(d.timelock));

        vm.stopBroadcast();

        string memory json = "deploy";
        vm.serializeAddress(json, "timelock", address(d.timelock));
        vm.serializeAddress(json, "kudanToken", address(d.kudan));
        vm.serializeAddress(json, "oracleRouter", address(d.oracle));
        vm.serializeAddress(json, "regimeController", address(d.regime));
        vm.serializeAddress(json, "kudanStaking", address(d.staking));
        vm.serializeAddress(json, "uniV3Twap", address(d.twap));
        vm.serializeAddress(json, "usdg", usdg);
        string memory out = vm.serializeAddress(json, "vault", address(d.vault));
        vm.writeJson(out, "./deployments/robinhood.json");

        string memory envFile = string.concat(
            "NEXT_PUBLIC_VAULT_ADDRESS=", vm.toString(address(d.vault)),
            "\nNEXT_PUBLIC_USDG_ADDRESS=", vm.toString(usdg),
            "\nNEXT_PUBLIC_RH_CHAIN_ID=", vm.toString(block.chainid),
            "\n"
        );
        vm.writeFile("./deployments/.env.local.frontend", envFile);

        console2.log("vault:", address(d.vault));
        console2.log("timelock:", address(d.timelock));
    }
}
