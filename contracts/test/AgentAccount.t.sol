// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AgentAccount} from "../src/AgentAccount.sol";
import {AgentAccountBase} from "./AgentAccountBase.sol";

contract AgentAccountTest is AgentAccountBase {
    uint256 internal expiresAt = T0 + 1 days;

    function _spend(uint256 amount) internal {
        vm.prank(address(account));
        usdc.transfer(other, amount);
    }

    // ---------- constructor ----------

    function test_ConstructorRejectsZeroSigner() public {
        vm.expectRevert(AgentAccount.ZeroSigner.selector);
        new AgentAccount(address(usdc), owner, address(0), _policy(1, 1, 1, _payees(payee)), new bytes32[](0));
    }

    function test_ConstructorStoresPolicy() public view {
        AgentAccount.Policy memory p = account.policy();
        assertEq(p.perTxCap, CAP);
        assertEq(p.budget, BUDGET);
        assertEq(p.expiresAt, expiresAt);
        assertEq(p.payees[0], payee);
        assertEq(account.owner(), owner);
        assertEq(account.signer(), agent);
    }

    // ---------- owner-only ----------

    function test_NonOwnerCannotSetPolicy() public {
        vm.prank(other);
        vm.expectRevert(AgentAccount.NotOwner.selector);
        account.setPolicy(_policy(1, 1, 1, _payees(payee)));
    }

    function test_NonOwnerCannotSetSigner() public {
        vm.prank(other);
        vm.expectRevert(AgentAccount.NotOwner.selector);
        account.setSigner(other);
    }

    function test_NonOwnerCannotSetDelegated() public {
        vm.prank(other);
        vm.expectRevert(AgentAccount.NotOwner.selector);
        account.setDelegated(bytes32(uint256(1)), true);
    }

    function test_NonOwnerCannotSetAgentId() public {
        vm.prank(other);
        vm.expectRevert(AgentAccount.NotOwner.selector);
        account.setAgentId(7);
    }

    function test_NonOwnerCannotSetRevoked() public {
        vm.prank(other);
        vm.expectRevert(AgentAccount.NotOwner.selector);
        account.setRevoked(true);
    }

    function test_NonOwnerCannotFund() public {
        vm.prank(other);
        vm.expectRevert(AgentAccount.NotOwner.selector);
        account.fund(1);
    }

    function test_NonOwnerCannotWithdraw() public {
        vm.prank(other);
        vm.expectRevert(AgentAccount.NotOwner.selector);
        account.withdraw(1);
    }

    // ---------- setters and events ----------

    function test_SetPolicyEmitsAndStores() public {
        AgentAccount.Policy memory p = _policy(5e6, 6e6, 123, _payees(other));
        vm.expectEmit(false, false, false, true, address(account));
        emit AgentAccount.PolicySet(p);
        vm.prank(owner);
        account.setPolicy(p);
        AgentAccount.Policy memory got = account.policy();
        assertEq(got.perTxCap, 5e6);
        assertEq(got.budget, 6e6);
        assertEq(got.expiresAt, 123);
        assertEq(got.payees[0], other);
    }

    function test_SetPolicyReplacesPayees() public {
        vm.prank(owner);
        account.setPolicy(_policy(CAP, BUDGET, uint64(expiresAt), _payees(other)));
        assertEq(account.check(payee, 1, T0 + 1), account.PAYEE_NOT_ALLOWED());
        assertEq(account.check(other, 1, T0 + 1), account.OK());
    }

    function test_SetSignerEmitsAndStores() public {
        vm.expectEmit(false, false, false, true, address(account));
        emit AgentAccount.SignerSet(other);
        vm.prank(owner);
        account.setSigner(other);
        assertEq(account.signer(), other);
    }

    function test_SetSignerRejectsZero() public {
        vm.prank(owner);
        vm.expectRevert(AgentAccount.ZeroSigner.selector);
        account.setSigner(address(0));
    }

    function test_SetDelegatedEmitsAndStores() public {
        bytes32 leaf = keccak256("leaf");
        vm.expectEmit(false, false, false, true, address(account));
        emit AgentAccount.DelegatedSet(leaf, true);
        vm.prank(owner);
        account.setDelegated(leaf, true);
        assertTrue(account.delegated(leaf));
        vm.prank(owner);
        account.setDelegated(leaf, false);
        assertFalse(account.delegated(leaf));
    }

    function test_SetAgentIdEmitsAndStores() public {
        vm.expectEmit(false, false, false, true, address(account));
        emit AgentAccount.AgentIdSet(42);
        vm.prank(owner);
        account.setAgentId(42);
        assertEq(account.agentId(), 42);
    }

    function test_SetRevokedEmitsAndStores() public {
        vm.expectEmit(false, false, false, true, address(account));
        emit AgentAccount.RevokedSet(true);
        vm.prank(owner);
        account.setRevoked(true);
        assertTrue(account.revoked());
    }

    // ---------- fund / withdraw / spent ----------

    function test_FundMovesUsdcAndEmits() public {
        uint256 ownerBefore = usdc.balanceOf(owner);
        vm.expectEmit(false, false, false, true, address(account));
        emit AgentAccount.Funded(20e6);
        vm.prank(owner);
        account.fund(20e6);
        assertEq(account.funded(), FUNDED + 20e6);
        assertEq(usdc.balanceOf(address(account)), FUNDED + 20e6);
        assertEq(usdc.balanceOf(owner), ownerBefore - 20e6);
    }

    function test_WithdrawMovesUsdcAndEmits() public {
        uint256 ownerBefore = usdc.balanceOf(owner);
        vm.expectEmit(false, false, false, true, address(account));
        emit AgentAccount.Withdrawn(40e6);
        vm.prank(owner);
        account.withdraw(40e6);
        assertEq(account.funded(), FUNDED - 40e6);
        assertEq(usdc.balanceOf(owner), ownerBefore + 40e6);
    }

    function test_WithdrawMoreThanFundedClampsToZero() public {
        usdc.mint(address(account), 50e6); // extra balance sent in directly
        vm.prank(owner);
        account.withdraw(FUNDED + 20e6);
        assertEq(account.funded(), 0);
        assertEq(usdc.balanceOf(address(account)), 30e6);
    }

    function test_WithdrawMoreThanBalanceReverts() public {
        vm.prank(owner);
        vm.expectRevert();
        account.withdraw(FUNDED + 1);
    }

    function test_SpentIsZeroWhenNothingSent() public view {
        assertEq(account.spent(), 0);
    }

    function test_SpentAfterTransferOut() public {
        _spend(12e6);
        assertEq(account.spent(), 12e6);
    }

    // ---------- check(): each reason ----------

    function test_CheckOk() public view {
        assertEq(account.check(payee, CAP, T0 + 1 hours), account.OK());
    }

    function test_CheckOkAtExactExpiry() public {
        vm.warp(expiresAt);
        assertEq(account.check(payee, 1, expiresAt), account.OK());
    }

    function test_CheckRevoked() public {
        vm.prank(owner);
        account.setRevoked(true);
        assertEq(account.check(payee, 1, T0 + 1), account.REVOKED());
    }

    function test_CheckExpiredByTimestamp() public {
        vm.warp(expiresAt + 1);
        assertEq(account.check(payee, 1, 0), account.EXPIRED());
    }

    function test_CheckExpiredByValidBefore() public view {
        assertEq(account.check(payee, 1, expiresAt + 1), account.EXPIRED());
    }

    function test_CheckPayeeNotAllowed() public view {
        assertEq(account.check(other, 1, T0 + 1), account.PAYEE_NOT_ALLOWED());
    }

    function test_CheckEmptyPayeeListAllowsNobody() public {
        vm.prank(owner);
        account.setPolicy(_policy(CAP, BUDGET, uint64(expiresAt), new address[](0)));
        assertEq(account.check(payee, 1, T0 + 1), account.PAYEE_NOT_ALLOWED());
        assertEq(account.check(address(0), 1, T0 + 1), account.PAYEE_NOT_ALLOWED());
    }

    function test_CheckOverPerTxCap() public view {
        assertEq(account.check(payee, CAP + 1, T0 + 1), account.OVER_PER_TX_CAP());
    }

    function test_CheckOverBudgetAfterSpends() public {
        _spend(25e6);
        assertEq(account.check(payee, 6e6, T0 + 1), account.OVER_BUDGET());
        assertEq(account.check(payee, 5e6, T0 + 1), account.OK());
    }

    function test_CheckOverBudgetWhenValueExceedsBudget() public {
        vm.prank(owner);
        account.setPolicy(_policy(100e6, 30e6, uint64(expiresAt), _payees(payee)));
        assertEq(account.check(payee, 40e6, T0 + 1), account.OVER_BUDGET());
    }

    // ---------- check(): ordering ----------

    function test_OrderRevokedBeatsExpired() public {
        vm.prank(owner);
        account.setRevoked(true);
        vm.warp(expiresAt + 1);
        assertEq(account.check(other, CAP + 1, expiresAt + 5), account.REVOKED());
    }

    function test_OrderExpiredBeatsPayee() public {
        vm.warp(expiresAt + 1);
        assertEq(account.check(other, 1, 0), account.EXPIRED());
    }

    function test_OrderPayeeBeatsCap() public view {
        assertEq(account.check(other, CAP + 1, T0 + 1), account.PAYEE_NOT_ALLOWED());
    }

    function test_OrderCapBeatsBudget() public {
        _spend(25e6);
        assertEq(account.check(payee, CAP + 1, T0 + 1), account.OVER_PER_TX_CAP());
    }
}
