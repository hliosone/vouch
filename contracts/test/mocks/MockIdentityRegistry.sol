// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

// Mirrors the real ERC-8004 IdentityRegistry: ids start at 0, register safe-mints to the caller,
// setMetadata needs owner or approval, metadata survives transfers.
contract MockIdentityRegistry is ERC721("AgentIdentity", "AGENT") {
    uint256 private _lastId;
    mapping(uint256 => string) public agentURI;
    mapping(uint256 => mapping(string => bytes)) private _metadata;

    function register(string memory uri) external returns (uint256 agentId) {
        agentId = _lastId++;
        _safeMint(msg.sender, agentId);
        agentURI[agentId] = uri;
    }

    function setMetadata(uint256 agentId, string memory key, bytes memory value) external {
        address o = _ownerOf(agentId);
        require(msg.sender == o || isApprovedForAll(o, msg.sender) || msg.sender == getApproved(agentId), "Not authorized");
        _metadata[agentId][key] = value;
    }

    function getMetadata(uint256 agentId, string memory key) external view returns (bytes memory) {
        return _metadata[agentId][key];
    }
}
