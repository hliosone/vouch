// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {AgentAccount} from "./AgentAccount.sol";
import {AgentAccountV2} from "./AgentAccountV2.sol";

interface IIdentityRegistry {
    function register(string calldata agentURI) external returns (uint256);
    function setMetadata(uint256 agentId, string calldata key, bytes calldata value) external;
    function transferFrom(address from, address to, uint256 tokenId) external;
}

// One transaction setup: register the ERC-8004 identity, create and fund the account, link them, hand the NFT to the human.
contract AgentAccountFactoryV2 is IERC721Receiver {
    using SafeERC20 for IERC20;

    error NotOwnMint();

    address public immutable usdc;
    address public immutable identityRegistry;

    event AccountCreated(address indexed owner, address indexed account, address signer);
    event AgentSetUp(address indexed account, uint256 indexed agentId);

    constructor(address usdc_, address identityRegistry_) {
        usdc = usdc_;
        identityRegistry = identityRegistry_;
    }

    function setup(
        address signer,
        AgentAccount.Policy calldata p,
        bytes32[] calldata delegatedLeaves,
        string calldata agentURI,
        uint256 amount,
        uint256 deadline,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external returns (address account, uint256 agentId) {
        agentId = IIdentityRegistry(identityRegistry).register(agentURI);
        account = address(new AgentAccountV2(usdc, msg.sender, signer, p, delegatedLeaves, agentId, amount));
        if (amount > 0) _fund(account, amount, deadline, v, r, s);
        IIdentityRegistry(identityRegistry).setMetadata(agentId, "vouch.account", abi.encode(account));
        IIdentityRegistry(identityRegistry).transferFrom(address(this), msg.sender, agentId);
        emit AccountCreated(msg.sender, account, signer);
        emit AgentSetUp(account, agentId);
    }

    function _fund(address account, uint256 amount, uint256 deadline, uint8 v, bytes32 r, bytes32 s) private {
        // A front-run permit or an existing allowance must not block the setup.
        try IERC20Permit(usdc).permit(msg.sender, address(this), amount, deadline, v, r, s) {} catch {}
        IERC20(usdc).safeTransferFrom(msg.sender, account, amount);
    }

    // Only accept the mint made by our own setup call, so no other NFT can be stranded here.
    function onERC721Received(address operator, address, uint256, bytes calldata) external view returns (bytes4) {
        if (msg.sender != identityRegistry || operator != address(this)) revert NotOwnMint();
        return IERC721Receiver.onERC721Received.selector;
    }
}
