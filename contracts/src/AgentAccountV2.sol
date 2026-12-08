// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AgentAccount} from "./AgentAccount.sol";

// Same account as AgentAccount, but agentId and funded are set at creation (one-transaction setup).
contract AgentAccountV2 is AgentAccount {
    constructor(
        address usdc_,
        address owner_,
        address signer_,
        Policy memory p,
        bytes32[] memory delegatedLeaves,
        uint256 agentId_,
        uint256 initialFunded
    ) AgentAccount(usdc_, owner_, signer_, p, delegatedLeaves) {
        agentId = agentId_;
        funded = initialFunded;
    }
}
