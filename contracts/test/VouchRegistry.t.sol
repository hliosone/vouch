// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {VouchRegistry} from "../src/VouchRegistry.sol";

contract VouchRegistryTest is Test {
    VouchRegistry internal reg;
    address internal issuer = makeAddr("issuer");
    address internal human = makeAddr("human");
    address internal rando = makeAddr("rando");

    bytes32 internal constant ROOT1 = keccak256("root1");
    bytes32 internal constant ROOT2 = keccak256("root2");

    function setUp() public {
        reg = new VouchRegistry(issuer);
    }

    function _get() internal view returns (bytes32 r, uint64 e, bool v) {
        return reg.attestationOf(human);
    }

    function test_ConstructorStoresIssuer() public view {
        assertEq(reg.issuer(), issuer);
    }

    function test_ConstructorRejectsZeroIssuer() public {
        vm.expectRevert(VouchRegistry.ZeroIssuer.selector);
        new VouchRegistry(address(0));
    }

    function test_NonIssuerCannotAttest() public {
        vm.prank(rando);
        vm.expectRevert(VouchRegistry.NotIssuer.selector);
        reg.attest(human, ROOT1, 100);
    }

    function test_NonIssuerCannotRevoke() public {
        vm.prank(rando);
        vm.expectRevert(VouchRegistry.NotIssuer.selector);
        reg.revoke(human);
    }

    function test_AttestStoresValues() public {
        vm.prank(issuer);
        reg.attest(human, ROOT1, 100);
        (bytes32 r, uint64 e, bool v) = _get();
        assertEq(r, ROOT1);
        assertEq(e, 100);
        assertFalse(v);
    }

    function test_UnknownHumanIsEmpty() public view {
        (bytes32 r, uint64 e, bool v) = _get();
        assertEq(r, bytes32(0));
        assertEq(e, 0);
        assertFalse(v);
    }

    function test_AttestOverwrites() public {
        vm.startPrank(issuer);
        reg.attest(human, ROOT1, 100);
        reg.attest(human, ROOT2, 200);
        vm.stopPrank();
        (bytes32 r, uint64 e, bool v) = _get();
        assertEq(r, ROOT2);
        assertEq(e, 200);
        assertFalse(v);
    }

    function test_RevokeSetsRevokedAndKeepsRest() public {
        vm.startPrank(issuer);
        reg.attest(human, ROOT1, 100);
        reg.revoke(human);
        vm.stopPrank();
        (bytes32 r, uint64 e, bool v) = _get();
        assertEq(r, ROOT1);
        assertEq(e, 100);
        assertTrue(v);
    }

    function test_ReattestClearsRevoked() public {
        vm.startPrank(issuer);
        reg.attest(human, ROOT1, 100);
        reg.revoke(human);
        reg.attest(human, ROOT2, 300);
        vm.stopPrank();
        (bytes32 r, uint64 e, bool v) = _get();
        assertEq(r, ROOT2);
        assertEq(e, 300);
        assertFalse(v);
    }

    function test_AttestEmitsEvent() public {
        vm.expectEmit(false, false, false, true, address(reg));
        emit VouchRegistry.Attested(human, ROOT1, 100);
        vm.prank(issuer);
        reg.attest(human, ROOT1, 100);
    }

    function test_RevokeEmitsEvent() public {
        vm.expectEmit(false, false, false, true, address(reg));
        emit VouchRegistry.AttestationRevoked(human);
        vm.prank(issuer);
        reg.revoke(human);
    }
}
