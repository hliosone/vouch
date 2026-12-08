// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AgentAccountBase} from "./AgentAccountBase.sol";

contract AgentAccountSignatureTest is AgentAccountBase {
    bytes4 internal constant MAGIC = 0x1626ba7e;
    bytes4 internal constant FAIL = 0xffffffff;
    bytes32 internal constant NONCE = keccak256("nonce");

    uint256 internal vb;

    function setUp() public override {
        super.setUp();
        vb = T0 + 1 hours;
    }

    function _hash(address to, uint256 value) internal view returns (bytes32) {
        return _digest(address(account), to, value, 0, vb, NONCE);
    }

    function test_ValidSignatureReturnsMagic() public view {
        bytes memory sig = _blob(agentKey, payee, 5e6, 0, vb, NONCE);
        assertEq(account.isValidSignature(_hash(payee, 5e6), sig), MAGIC);
    }

    function test_WrongSignerReturnsFail() public view {
        bytes memory sig = _blob(strangerKey, payee, 5e6, 0, vb, NONCE);
        assertEq(account.isValidSignature(_hash(payee, 5e6), sig), FAIL);
    }

    function test_DigestForOtherValueReturnsFail() public view {
        bytes memory sig = _blob(agentKey, payee, 5e6, 0, vb, NONCE);
        assertEq(account.isValidSignature(_hash(payee, 6e6), sig), FAIL);
    }

    function test_DigestForOtherFromReturnsFail() public view {
        bytes memory sig = _blob(agentKey, payee, 5e6, 0, vb, NONCE);
        bytes32 h = _digest(other, payee, 5e6, 0, vb, NONCE);
        assertEq(account.isValidSignature(h, sig), FAIL);
    }

    function test_PolicyViolationReturnsFail() public view {
        bytes memory sig = _blob(agentKey, payee, CAP + 1, 0, vb, NONCE);
        assertEq(account.isValidSignature(_hash(payee, CAP + 1), sig), FAIL);
    }

    function test_RevokedAccountReturnsFail() public {
        bytes memory sig = _blob(agentKey, payee, 5e6, 0, vb, NONCE);
        vm.prank(owner);
        account.setRevoked(true);
        assertEq(account.isValidSignature(_hash(payee, 5e6), sig), FAIL);
    }

    function test_GarbageAgentSigReturnsFail() public view {
        bytes memory sig = abi.encode(payee, 5e6, uint256(0), vb, NONCE, new bytes(65));
        assertEq(account.isValidSignature(_hash(payee, 5e6), sig), FAIL);
    }

    function test_GarbageBlobReturnsFail() public view {
        bytes memory sig = new bytes(300);
        for (uint256 i; i < sig.length; ++i) sig[i] = 0xff;
        assertEq(account.isValidSignature(_hash(payee, 5e6), sig), FAIL);
    }

    function test_EmptySignatureReturnsFail() public view {
        assertEq(account.isValidSignature(_hash(payee, 5e6), ""), FAIL);
    }

    function test_ShortSignatureReturnsFail() public view {
        assertEq(account.isValidSignature(_hash(payee, 5e6), new bytes(65)), FAIL);
        assertEq(account.isValidSignature(_hash(payee, 5e6), new bytes(223)), FAIL);
    }

    function test_HugeOffsetReturnsFail() public view {
        bytes memory sig = abi.encode(payee, 5e6, uint256(0), vb, NONCE, uint256(1 << 255), new bytes(96));
        assertEq(account.isValidSignature(_hash(payee, 5e6), sig), FAIL);
    }

    function test_HugeLengthReturnsFail() public view {
        // offset word (192) is valid, but the length word at that offset is huge
        bytes memory sig = abi.encode(payee, 5e6, uint256(0), vb, NONCE, uint256(192), uint256(1 << 255), new bytes(64));
        assertEq(account.isValidSignature(_hash(payee, 5e6), sig), FAIL);
    }

    function test_MaxUintOffsetAndLengthReturnFail() public view {
        bytes memory a = abi.encode(payee, 5e6, uint256(0), vb, NONCE, type(uint256).max, new bytes(96));
        assertEq(account.isValidSignature(_hash(payee, 5e6), a), FAIL);
        bytes memory b = abi.encode(payee, 5e6, uint256(0), vb, NONCE, uint256(192), type(uint256).max, new bytes(64));
        assertEq(account.isValidSignature(_hash(payee, 5e6), b), FAIL);
    }

    function test_DirtyToWordReturnsFail() public view {
        bytes memory sig = abi.encode(uint256(type(uint160).max) + 1, 5e6, uint256(0), vb, NONCE, uint256(192), uint256(65), new bytes(96));
        assertEq(account.isValidSignature(bytes32(0), sig), FAIL);
    }
}
