// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract VouchRegistry {
    struct Attestation {
        bytes32 root;
        uint64 expiresAt;
        bool revoked;
    }

    error NotIssuer();
    error ZeroIssuer();

    address public immutable issuer;
    mapping(address => Attestation) private _attestations;

    event Attested(address human, bytes32 root, uint64 expiresAt);
    event AttestationRevoked(address human);

    constructor(address issuer_) {
        if (issuer_ == address(0)) revert ZeroIssuer();
        issuer = issuer_;
    }

    modifier onlyIssuer() {
        if (msg.sender != issuer) revert NotIssuer();
        _;
    }

    function attest(address human, bytes32 root, uint64 expiresAt) external onlyIssuer {
        _attestations[human] = Attestation(root, expiresAt, false);
        emit Attested(human, root, expiresAt);
    }

    function revoke(address human) external onlyIssuer {
        _attestations[human].revoked = true;
        emit AttestationRevoked(human);
    }

    function attestationOf(address human) external view returns (bytes32 root, uint64 expiresAt, bool revoked) {
        Attestation storage a = _attestations[human];
        return (a.root, a.expiresAt, a.revoked);
    }
}
