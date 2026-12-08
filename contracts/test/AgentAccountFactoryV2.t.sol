// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {AgentAccount} from "../src/AgentAccount.sol";
import {AgentAccountV2} from "../src/AgentAccountV2.sol";
import {AgentAccountFactoryV2} from "../src/AgentAccountFactoryV2.sol";
import {MockUSDCPermit} from "./mocks/MockUSDCPermit.sol";
import {MockIdentityRegistry} from "./mocks/MockIdentityRegistry.sol";

contract AgentAccountFactoryV2Test is Test {
    event AccountCreated(address indexed owner, address indexed account, address signer);
    event AgentSetUp(address indexed account, uint256 indexed agentId);

    MockUSDCPermit internal usdc;
    MockIdentityRegistry internal registry;
    AgentAccountFactoryV2 internal factory;

    address internal human;
    uint256 internal humanKey;
    address internal agent;
    uint256 internal agentKey;
    address internal payee = makeAddr("payee");
    bytes32 internal constant LEAF = keccak256("leaf");
    uint256 internal constant T0 = 1_700_000_000;
    uint256 internal constant AMOUNT = 100e6;
    string internal constant URI = "ipfs://agent";

    function setUp() public {
        vm.warp(T0);
        (human, humanKey) = makeAddrAndKey("human");
        (agent, agentKey) = makeAddrAndKey("agent");
        usdc = new MockUSDCPermit();
        registry = new MockIdentityRegistry();
        factory = new AgentAccountFactoryV2(address(usdc), address(registry));
        usdc.mint(human, 1_000e6);
    }

    function _policy() internal view returns (AgentAccount.Policy memory) {
        address[] memory payees = new address[](1);
        payees[0] = payee;
        return AgentAccount.Policy(10e6, 30e6, uint64(T0 + 1 days), payees);
    }

    function _leaves() internal pure returns (bytes32[] memory l) {
        l = new bytes32[](1);
        l[0] = LEAF;
    }

    function _permit(uint256 key, address from, uint256 value, uint256 deadline)
        internal
        view
        returns (uint8 v, bytes32 r, bytes32 s)
    {
        bytes32 h = keccak256(
            abi.encode(usdc.PERMIT_TYPEHASH(), from, address(factory), value, usdc.nonces(from), deadline)
        );
        (v, r, s) = vm.sign(key, keccak256(abi.encodePacked(hex"1901", usdc.DOMAIN_SEPARATOR(), h)));
    }

    function _setup(uint256 amount) internal returns (AgentAccountV2 a, uint256 id) {
        (uint8 v, bytes32 r, bytes32 s) = _permit(humanKey, human, amount, T0 + 1 hours);
        vm.prank(human);
        (address acct, uint256 agentId) =
            factory.setup(agent, _policy(), _leaves(), URI, amount, T0 + 1 hours, v, r, s);
        return (AgentAccountV2(acct), agentId);
    }

    function test_SetupStoresState() public {
        (AgentAccountV2 a, uint256 id) = _setup(AMOUNT);
        assertEq(a.owner(), human);
        assertEq(a.signer(), agent);
        assertEq(a.usdc(), address(usdc));
        assertEq(a.agentId(), id);
        assertEq(a.funded(), AMOUNT);
        assertEq(usdc.balanceOf(address(a)), AMOUNT);
        assertEq(a.spent(), 0);
        assertTrue(a.delegated(LEAF));
        AgentAccount.Policy memory p = a.policy();
        assertEq(p.perTxCap, 10e6);
        assertEq(p.budget, 30e6);
        assertEq(p.expiresAt, T0 + 1 days);
        assertEq(p.payees[0], payee);
    }

    function test_HumanOwnsNft() public {
        (, uint256 id) = _setup(AMOUNT);
        assertEq(registry.ownerOf(id), human);
        assertEq(registry.agentURI(id), URI);
    }

    function test_MetadataPointsToAccount() public {
        (AgentAccountV2 a, uint256 id) = _setup(AMOUNT);
        assertEq(abi.decode(registry.getMetadata(id, "vouch.account"), (address)), address(a));
    }

    function test_FactoryHoldsNothing() public {
        _setup(AMOUNT);
        assertEq(usdc.balanceOf(address(factory)), 0);
        assertEq(registry.balanceOf(address(factory)), 0);
        assertEq(usdc.allowance(human, address(factory)), 0);
    }

    function test_EmitsEvents() public {
        (uint8 v, bytes32 r, bytes32 s) = _permit(humanKey, human, AMOUNT, T0 + 1 hours);
        address predicted = vm.computeCreateAddress(address(factory), vm.getNonce(address(factory)));
        vm.expectEmit(true, true, false, true, address(factory));
        emit AccountCreated(human, predicted, agent);
        vm.expectEmit(true, true, false, false, address(factory));
        emit AgentSetUp(predicted, 0);
        vm.prank(human);
        factory.setup(agent, _policy(), _leaves(), URI, AMOUNT, T0 + 1 hours, v, r, s);
    }

    function test_SecondSetupGetsNextId() public {
        (, uint256 first) = _setup(AMOUNT);
        (, uint256 second) = _setup(AMOUNT);
        assertEq(second, first + 1);
    }

    function test_AmountZeroSkipsPermit() public {
        vm.prank(human);
        (address acct, uint256 id) = factory.setup(agent, _policy(), _leaves(), URI, 0, 0, 0, bytes32(0), bytes32(0));
        assertEq(AgentAccountV2(acct).funded(), 0);
        assertEq(usdc.balanceOf(acct), 0);
        assertEq(usdc.nonces(human), 0);
        assertEq(registry.ownerOf(id), human);
    }

    function test_BadPermitReverts() public {
        (uint8 v, bytes32 r, bytes32 s) = _permit(agentKey, human, AMOUNT, T0 + 1 hours);
        vm.prank(human);
        vm.expectRevert();
        factory.setup(agent, _policy(), _leaves(), URI, AMOUNT, T0 + 1 hours, v, r, s);
        assertEq(usdc.balanceOf(human), 1_000e6);
    }

    function test_ExpiredPermitReverts() public {
        (uint8 v, bytes32 r, bytes32 s) = _permit(humanKey, human, AMOUNT, T0 - 1);
        vm.prank(human);
        vm.expectRevert();
        factory.setup(agent, _policy(), _leaves(), URI, AMOUNT, T0 - 1, v, r, s);
    }

    function test_PermitForSmallerAmountReverts() public {
        (uint8 v, bytes32 r, bytes32 s) = _permit(humanKey, human, AMOUNT - 1, T0 + 1 hours);
        vm.prank(human);
        vm.expectRevert();
        factory.setup(agent, _policy(), _leaves(), URI, AMOUNT, T0 + 1 hours, v, r, s);
    }

    function test_FrontRunPermitStillSucceeds() public {
        (uint8 v, bytes32 r, bytes32 s) = _permit(humanKey, human, AMOUNT, T0 + 1 hours);
        usdc.permit(human, address(factory), AMOUNT, T0 + 1 hours, v, r, s);
        vm.prank(human);
        (address acct,) = factory.setup(agent, _policy(), _leaves(), URI, AMOUNT, T0 + 1 hours, v, r, s);
        assertEq(usdc.balanceOf(acct), AMOUNT);
    }

    function test_ExistingAllowanceNeedsNoPermit() public {
        vm.prank(human);
        usdc.approve(address(factory), AMOUNT);
        vm.prank(human);
        (address acct,) = factory.setup(agent, _policy(), _leaves(), URI, AMOUNT, 0, 0, bytes32(0), bytes32(0));
        assertEq(usdc.balanceOf(acct), AMOUNT);
    }

    function test_CallerCannotUseSomeoneElsesPermit() public {
        (uint8 v, bytes32 r, bytes32 s) = _permit(humanKey, human, AMOUNT, T0 + 1 hours);
        address mallory = makeAddr("mallory");
        vm.prank(mallory);
        vm.expectRevert();
        factory.setup(mallory, _policy(), _leaves(), URI, AMOUNT, T0 + 1 hours, v, r, s);
    }

    function test_FactoryRejectsForeignNft() public {
        address other = makeAddr("other");
        vm.startPrank(other);
        uint256 id = registry.register("x");
        vm.expectRevert(AgentAccountFactoryV2.NotOwnMint.selector);
        registry.safeTransferFrom(other, address(factory), id);
        vm.stopPrank();
    }

    function test_OnReceivedRejectsDirectCall() public {
        vm.expectRevert(AgentAccountFactoryV2.NotOwnMint.selector);
        factory.onERC721Received(address(factory), address(0), 0, "");
    }

    // check() and isValidSignature behave as in AgentAccount.

    function _blob(AgentAccountV2 a, uint256 key, address to, uint256 value, uint256 vb, bytes32 nonce)
        internal
        view
        returns (bytes memory)
    {
        bytes32 sh = keccak256(
            abi.encode(usdc.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(), address(a), to, value, uint256(0), vb, nonce)
        );
        bytes32 d = keccak256(abi.encodePacked(hex"1901", usdc.DOMAIN_SEPARATOR(), sh));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, d);
        return abi.encode(to, value, uint256(0), vb, nonce, abi.encodePacked(r, s, v));
    }

    function test_CheckReasons() public {
        (AgentAccountV2 a,) = _setup(AMOUNT);
        uint256 vb = T0 + 1 hours;
        assertEq(a.check(payee, 5e6, vb), 0);
        assertEq(a.check(makeAddr("x"), 5e6, vb), 3);
        assertEq(a.check(payee, 20e6, vb), 4);
        assertEq(a.check(payee, 5e6, T0 + 2 days), 2);
        vm.prank(human);
        a.setRevoked(true);
        assertEq(a.check(payee, 5e6, vb), 1);
    }

    function test_IsValidSignatureOkAndWrongSigner() public {
        (AgentAccountV2 a,) = _setup(AMOUNT);
        uint256 vb = T0 + 1 hours;
        bytes32 nonce = keccak256("n");
        bytes32 sh = keccak256(
            abi.encode(usdc.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(), address(a), payee, 5e6, uint256(0), vb, nonce)
        );
        bytes32 d = keccak256(abi.encodePacked(hex"1901", usdc.DOMAIN_SEPARATOR(), sh));
        assertEq(a.isValidSignature(d, _blob(a, agentKey, payee, 5e6, vb, nonce)), bytes4(0x1626ba7e));
        assertEq(a.isValidSignature(d, _blob(a, humanKey, payee, 5e6, vb, nonce)), bytes4(0xffffffff));
        assertEq(a.isValidSignature(d, hex"1234"), bytes4(0xffffffff));
    }

    function test_EndToEndPaymentsAndBudget() public {
        (AgentAccountV2 a,) = _setup(AMOUNT);
        uint256 vb = T0 + 1 hours;
        for (uint256 i; i < 3; ++i) {
            usdc.transferWithAuthorization(address(a), payee, 10e6, 0, vb, bytes32(i), _blob(a, agentKey, payee, 10e6, vb, bytes32(i)));
        }
        assertEq(usdc.balanceOf(payee), 30e6);
        assertEq(a.spent(), 30e6);
        bytes memory sig = _blob(a, agentKey, payee, 10e6, vb, bytes32(uint256(3)));
        vm.expectRevert();
        usdc.transferWithAuthorization(address(a), payee, 10e6, 0, vb, bytes32(uint256(3)), sig);
    }

    function test_WithdrawWorksForHuman() public {
        (AgentAccountV2 a,) = _setup(AMOUNT);
        vm.prank(human);
        a.withdraw(40e6);
        assertEq(a.funded(), 60e6);
        assertEq(usdc.balanceOf(human), 940e6);
    }
}
