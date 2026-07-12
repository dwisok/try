// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {KudanToken} from "../src/KudanToken.sol";
import {KudanVault} from "../src/KudanVault.sol";
import {KudanStaking} from "../src/KudanStaking.sol";
import {OracleRouter} from "../src/OracleRouter.sol";
import {RegimeController} from "../src/RegimeController.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockAggregator} from "../src/mocks/MockAggregator.sol";
import {MockPyth} from "../src/mocks/MockPyth.sol";
import {MockTwap} from "../src/mocks/MockTwap.sol";
import {IPyth} from "../src/interfaces/IPyth.sol";

/// @notice Testnet / local-anvil deploy: mock xStocks, mock feeds, mock
/// TWAP, deployer keeps ownership (no timelock friction), everything
/// funded and ready for the LIVE mode of the web app.
///
/// Env: PRIVATE_KEY (defaults to anvil #0 when unset).
contract DeployTestnet is Script {
    uint256 private constant ANVIL_KEY = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;

    struct Asset {
        string symbol;
        int256 price8; // 8-decimal feed answer
        uint16 haircutBps;
    }

    function run() external {
        uint256 pk = vm.envOr("PRIVATE_KEY", ANVIL_KEY);
        address deployer = vm.addr(pk);

        vm.startBroadcast(pk);

        MockERC20 usdg = new MockERC20("Global Dollar", "USDG", 18);
        KudanToken kudan = new KudanToken();
        MockPyth pyth = new MockPyth();
        MockTwap twap = new MockTwap(); // 0.50 USDG per KUDAN
        OracleRouter oracle = new OracleRouter(deployer, IPyth(address(pyth)));
        // EST winter schedule: 14:30–21:00 UTC.
        RegimeController regime = new RegimeController(deployer, 52_200, 75_600);
        KudanStaking staking = new KudanStaking(deployer, IERC20(address(kudan)), IERC20(address(usdg)));
        KudanVault vault = new KudanVault(
            deployer,
            IERC20(address(usdg)),
            IERC20(address(kudan)),
            oracle,
            regime,
            staking,
            twap,
            deployer
        );
        staking.setVault(address(vault), deployer);
        vault.setGuardian(deployer);

        // Mock xStocks + native Stock Tokens with feeds and markets.
        Asset[8] memory assets = [
            Asset("xNVDA", 184.62e8, 10_000),
            Asset("xTSLA", 342.10e8, 9_000),
            Asset("xAAPL", 254.30e8, 10_000),
            Asset("xMSTR", 415.75e8, 7_500),
            Asset("NVDA", 184.62e8, 10_000),
            Asset("TSLA", 342.10e8, 9_000),
            Asset("AAPL", 254.30e8, 10_000),
            Asset("MSTR", 415.75e8, 7_500)
        ];

        string memory json = "testnet";
        vm.serializeAddress(json, "usdg", address(usdg));
        vm.serializeAddress(json, "kudanToken", address(kudan));
        vm.serializeAddress(json, "oracleRouter", address(oracle));
        vm.serializeAddress(json, "regimeController", address(regime));
        vm.serializeAddress(json, "kudanStaking", address(staking));
        vm.serializeAddress(json, "mockPyth", address(pyth));
        vm.serializeAddress(json, "mockTwap", address(twap));

        for (uint256 i = 0; i < assets.length; i++) {
            MockERC20 token = new MockERC20(assets[i].symbol, assets[i].symbol, 18);
            MockAggregator feed = new MockAggregator(8, assets[i].price8);
            oracle.setFeed(address(token), feed, bytes32(0), 30 days, 200);
            vault.addMarket(address(token), assets[i].haircutBps, uint128(25_000_000e18));
            token.mint(deployer, 1_000_000e18);
            vm.serializeAddress(json, assets[i].symbol, address(token));
            vm.serializeAddress(json, string.concat("feed_", assets[i].symbol), address(feed));
        }

        // Seed liquidity: 5M USDG supplied, deployer holds spare balances.
        usdg.mint(deployer, 20_000_000e18);
        usdg.approve(address(vault), type(uint256).max);
        vault.deposit(5_000_000e18, deployer);

        vm.stopBroadcast();

        string memory out = vm.serializeAddress(json, "vault", address(vault));
        vm.writeJson(out, "./deployments/robinhood.json");

        string memory envFile = string.concat(
            "NEXT_PUBLIC_VAULT_ADDRESS=", vm.toString(address(vault)),
            "\nNEXT_PUBLIC_USDG_ADDRESS=", vm.toString(address(usdg)),
            "\nNEXT_PUBLIC_RH_CHAIN_RPC=http://127.0.0.1:8545",
            "\nNEXT_PUBLIC_RH_CHAIN_ID=", vm.toString(block.chainid),
            "\n"
        );
        vm.writeFile("./deployments/.env.local.frontend", envFile);

        console2.log("vault:", address(vault));
        console2.log("usdg:", address(usdg));
        console2.log("kudan:", address(kudan));
    }
}
