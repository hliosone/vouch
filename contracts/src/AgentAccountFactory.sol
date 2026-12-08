// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AgentAccount} from "./AgentAccount.sol";

contract AgentAccountFactory {
    address public immutable usdc;

    event AccountCreated(address indexed owner, address indexed account, address signer);

    constructor(address usdc_) {
        usdc = usdc_;
    }

    function create(address signer, AgentAccount.Policy calldata p, bytes32[] calldata delegatedLeaves)
        external
        returns (address account)
    {
        account = address(new AgentAccount(usdc, msg.sender, signer, p, delegatedLeaves));
        emit AccountCreated(msg.sender, account, signer);
    }
}
