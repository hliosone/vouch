// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {AgentAccount} from "../src/AgentAccount.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";

// Shared fixture. Holds no test functions.
abstract contract AgentAccountBase is Test {
    MockUSDC internal usdc;
    AgentAccount internal account;

    address internal owner = makeAddr("owner");
    address internal payee = makeAddr("payee");
    address internal other = makeAddr("other");
    address internal agent;
    uint256 internal agentKey;
    address internal stranger;
    uint256 internal strangerKey;

    uint256 internal constant T0 = 1_700_000_000;
    uint256 internal constant CAP = 10e6;
    uint256 internal constant BUDGET = 30e6;
    uint256 internal constant FUNDED = 100e6;

    function setUp() public virtual {
        vm.warp(T0);
        (agent, agentKey) = makeAddrAndKey("agent");
        (stranger, strangerKey) = makeAddrAndKey("stranger");
        usdc = new MockUSDC();
        address[] memory payees = new address[](1);
        payees[0] = payee;
        account = new AgentAccount(
            address(usdc), owner, agent, _policy(CAP, BUDGET, uint64(T0 + 1 days), payees), new bytes32[](0)
        );
        usdc.mint(owner, 1_000e6);
        vm.startPrank(owner);
        usdc.approve(address(account), type(uint256).max);
        account.fund(FUNDED);
        vm.stopPrank();
    }

    function _policy(uint256 cap, uint256 budget, uint64 exp, address[] memory payees)
        internal
        pure
        returns (AgentAccount.Policy memory)
    {
        return AgentAccount.Policy(cap, budget, exp, payees);
    }

    function _payees(address a) internal pure returns (address[] memory p) {
        p = new address[](1);
        p[0] = a;
    }

    // EIP-712 digest of TransferWithAuthorization as the token computes it.
    function _digest(address from, address to, uint256 value, uint256 va, uint256 vb, bytes32 nonce)
        internal
        view
        returns (bytes32)
    {
        bytes32 structHash = keccak256(
            abi.encode(usdc.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(), from, to, value, va, vb, nonce)
        );
        return keccak256(abi.encodePacked(hex"1901", usdc.DOMAIN_SEPARATOR(), structHash));
    }

    // Wrapped signature: abi.encode(to,value,validAfter,validBefore,nonce,agentSig), signed with `key`.
    function _blob(uint256 key, address to, uint256 value, uint256 va, uint256 vb, bytes32 nonce)
        internal
        view
        returns (bytes memory)
    {
        bytes32 d = _digest(address(account), to, value, va, vb, nonce);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, d);
        return abi.encode(to, value, va, vb, nonce, abi.encodePacked(r, s, v));
    }
}
