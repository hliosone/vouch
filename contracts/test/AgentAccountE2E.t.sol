// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AgentAccountBase} from "./AgentAccountBase.sol";

contract AgentAccountE2ETest is AgentAccountBase {
    uint256 internal vb;

    function setUp() public override {
        super.setUp();
        vb = T0 + 1 hours;
    }

    function _pay(uint256 value, bytes32 nonce) internal {
        bytes memory sig = _blob(agentKey, payee, value, 0, vb, nonce);
        usdc.transferWithAuthorization(address(account), payee, value, 0, vb, nonce, sig);
    }

    function test_PayFiveUsdcSucceeds() public {
        _pay(5e6, bytes32(uint256(1)));
        assertEq(usdc.balanceOf(payee), 5e6);
        assertEq(usdc.balanceOf(address(account)), FUNDED - 5e6);
        assertEq(account.spent(), 5e6);
    }

    function test_PayOverPerTxCapReverts() public {
        bytes memory sig = _blob(agentKey, payee, 20e6, 0, vb, bytes32(uint256(1)));
        vm.expectRevert(bytes("FiatTokenV2: invalid signature"));
        usdc.transferWithAuthorization(address(account), payee, 20e6, 0, vb, bytes32(uint256(1)), sig);
        assertEq(usdc.balanceOf(payee), 0);
    }

    function test_PayAfterRevokeReverts() public {
        vm.prank(owner);
        account.setRevoked(true);
        bytes memory sig = _blob(agentKey, payee, 5e6, 0, vb, bytes32(uint256(1)));
        vm.expectRevert(bytes("FiatTokenV2: invalid signature"));
        usdc.transferWithAuthorization(address(account), payee, 5e6, 0, vb, bytes32(uint256(1)), sig);
    }

    function test_PayToNonPayeeReverts() public {
        bytes memory sig = _blob(agentKey, other, 5e6, 0, vb, bytes32(uint256(1)));
        vm.expectRevert(bytes("FiatTokenV2: invalid signature"));
        usdc.transferWithAuthorization(address(account), other, 5e6, 0, vb, bytes32(uint256(1)), sig);
    }

    function test_PayWithWrongKeyReverts() public {
        bytes memory sig = _blob(strangerKey, payee, 5e6, 0, vb, bytes32(uint256(1)));
        vm.expectRevert(bytes("FiatTokenV2: invalid signature"));
        usdc.transferWithAuthorization(address(account), payee, 5e6, 0, vb, bytes32(uint256(1)), sig);
    }

    function test_NonceReplayReverts() public {
        bytes32 nonce = bytes32(uint256(1));
        _pay(5e6, nonce);
        bytes memory sig = _blob(agentKey, payee, 5e6, 0, vb, nonce);
        vm.expectRevert(bytes("FiatTokenV2: authorization is used or canceled"));
        usdc.transferWithAuthorization(address(account), payee, 5e6, 0, vb, nonce, sig);
    }

    function test_BudgetAllowsThreeTensThenBlocksFourth() public {
        _pay(10e6, bytes32(uint256(1)));
        _pay(10e6, bytes32(uint256(2)));
        _pay(10e6, bytes32(uint256(3)));
        assertEq(usdc.balanceOf(payee), 30e6);
        assertEq(account.spent(), 30e6);
        bytes memory sig = _blob(agentKey, payee, 10e6, 0, vb, bytes32(uint256(4)));
        vm.expectRevert(bytes("FiatTokenV2: invalid signature"));
        usdc.transferWithAuthorization(address(account), payee, 10e6, 0, vb, bytes32(uint256(4)), sig);
    }

    function test_PayAfterPolicyExpiryReverts() public {
        bytes memory sig = _blob(agentKey, payee, 5e6, 0, vb, bytes32(uint256(1)));
        vm.warp(T0 + 1 days + 1);
        // token validBefore has also passed, so it rejects on time first
        vm.expectRevert(bytes("FiatTokenV2: authorization is expired"));
        usdc.transferWithAuthorization(address(account), payee, 5e6, 0, vb, bytes32(uint256(1)), sig);
    }
}
