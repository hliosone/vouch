// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {AgentAccount} from "../src/AgentAccount.sol";
import {AgentAccountFactory} from "../src/AgentAccountFactory.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";

contract AgentAccountFactoryTest is Test {
    AgentAccountFactory internal factory;
    MockUSDC internal usdc;
    address internal creator = makeAddr("creator");
    address internal signer = makeAddr("signer");
    address internal payee = makeAddr("payee");
    bytes32 internal constant LEAF = keccak256("leaf");

    function setUp() public {
        usdc = new MockUSDC();
        factory = new AgentAccountFactory(address(usdc));
    }

    function _create() internal returns (AgentAccount) {
        address[] memory payees = new address[](1);
        payees[0] = payee;
        bytes32[] memory leaves = new bytes32[](1);
        leaves[0] = LEAF;
        vm.prank(creator);
        return AgentAccount(factory.create(signer, AgentAccount.Policy(10e6, 30e6, 2_000_000_000, payees), leaves));
    }

    function test_FactoryStoresUsdc() public view {
        assertEq(factory.usdc(), address(usdc));
    }

    function test_OwnerIsMsgSender() public {
        AgentAccount a = _create();
        assertEq(a.owner(), creator);
        assertEq(a.usdc(), address(usdc));
    }

    function test_SignerStored() public {
        assertEq(_create().signer(), signer);
    }

    function test_PolicyStored() public {
        AgentAccount.Policy memory p = _create().policy();
        assertEq(p.perTxCap, 10e6);
        assertEq(p.budget, 30e6);
        assertEq(p.expiresAt, 2_000_000_000);
        assertEq(p.payees.length, 1);
        assertEq(p.payees[0], payee);
    }

    function test_LeavesDelegated() public {
        AgentAccount a = _create();
        assertTrue(a.delegated(LEAF));
        assertFalse(a.delegated(keccak256("not a leaf")));
    }

    function test_EmitsAccountCreated() public {
        address predicted = vm.computeCreateAddress(address(factory), vm.getNonce(address(factory)));
        vm.expectEmit(true, true, false, true, address(factory));
        emit AgentAccountFactory.AccountCreated(creator, predicted, signer);
        AgentAccount a = _create();
        assertEq(address(a), predicted);
    }
}
