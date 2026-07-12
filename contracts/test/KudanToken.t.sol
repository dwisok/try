// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {KudanToken} from "../src/KudanToken.sol";

contract KudanTokenTest is Test {
    bytes32 private constant PERMIT_TYPEHASH =
        keccak256("Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)");

    KudanToken internal token;
    address internal deployer;

    function setUp() public {
        deployer = makeAddr("deployer");
        vm.prank(deployer);
        token = new KudanToken();
    }

    function test_TotalSupplyIsOneBillionToDeployer() public view {
        assertEq(token.totalSupply(), 1_000_000_000e18);
        assertEq(token.TOTAL_SUPPLY(), 1_000_000_000e18);
        assertEq(token.balanceOf(deployer), 1_000_000_000e18);
    }

    function test_Metadata() public view {
        assertEq(token.name(), "Kudan");
        assertEq(token.symbol(), "KUDAN");
        assertEq(token.decimals(), 18);
    }

    function test_NoMintFunctionExists() public {
        address attacker = makeAddr("attacker");
        vm.prank(attacker);
        (bool success,) = address(token).call(abi.encodeWithSignature("mint(address,uint256)", attacker, 1e18));
        assertFalse(success, "mint(address,uint256) should not exist");
        assertEq(token.totalSupply(), 1_000_000_000e18);
    }

    function test_PermitSignatureWorks() public {
        (address owner, uint256 ownerPk) = makeAddrAndKey("permitOwner");
        address spender = makeAddr("spender");
        uint256 value = 123e18;
        uint256 deadline = block.timestamp + 1 hours;

        vm.prank(deployer);
        token.transfer(owner, value);

        bytes32 structHash =
            keccak256(abi.encode(PERMIT_TYPEHASH, owner, spender, value, token.nonces(owner), deadline));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", token.DOMAIN_SEPARATOR(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(ownerPk, digest);

        token.permit(owner, spender, value, deadline, v, r, s);

        assertEq(token.allowance(owner, spender), value);
        assertEq(token.nonces(owner), 1);

        // Spender can pull the approved amount.
        vm.prank(spender);
        token.transferFrom(owner, spender, value);
        assertEq(token.balanceOf(spender), value);
    }

    function test_PermitRejectsWrongSigner() public {
        (address owner,) = makeAddrAndKey("permitOwner");
        (, uint256 malloryPk) = makeAddrAndKey("mallory");
        address spender = makeAddr("spender");
        uint256 deadline = block.timestamp + 1 hours;

        bytes32 structHash = keccak256(abi.encode(PERMIT_TYPEHASH, owner, spender, 1e18, token.nonces(owner), deadline));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", token.DOMAIN_SEPARATOR(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(malloryPk, digest);

        vm.expectRevert();
        token.permit(owner, spender, 1e18, deadline, v, r, s);
    }
}
