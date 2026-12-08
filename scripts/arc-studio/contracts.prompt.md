Project: Vouch, permissioned x402 for AI agents on Arc Testnet. The attached SPEC.md is the frozen interface: follow its "Contracts" section exactly (names, signatures, events, reason codes, check order). The attached packages/core/src/index.ts holds the TypeScript ABIs that must match your contracts.

Rigor: balanced, security first. Keep the code short and plain. No em dash characters anywhere in code or comments.

Build in contracts/ (Foundry, Solidity 0.8.28, OpenZeppelin for ECDSA and IERC1271):

1. src/VouchRegistry.sol: per-human attestation (root, expiresAt, revoked), immutable issuer.
2. src/AgentAccount.sol: the agent smart account from the spec. Owner immutable, signer, Policy, payees mapping, funded, agentId, delegated leaves, revoked. check() never reverts. isValidSignature decodes abi.encode(to, value, validAfter, validBefore, nonce, agentSig), rebuilds the USDC TransferWithAuthorization digest with from = address(this) using the token's DOMAIN_SEPARATOR(), requires digest == hash, ECDSA.recover(hash, agentSig) == signer and check(...) == 0, returns 0x1626ba7e or 0xffffffff, never reverts (use tryRecover and a try/catch-free decode guard: return 0xffffffff when sig is too short).
3. src/AgentAccountFactory.sol: create(signer, policy, delegatedLeaves) deploys an AgentAccount owned by msg.sender.
4. test/mocks/MockUSDC.sol: minimal ERC-20 (6 decimals) with EIP-712 domain name "USDC" version "2", authorizationState, and transferWithAuthorization in both forms (v,r,s and bytes signature). Signature check must code-route like FiatToken v2.2: OpenZeppelin SignatureChecker.isValidSignatureNow(from, digest, signature).
5. Tests (forge test), one per behavior:
   - registry: only issuer attests and revokes; attestationOf values.
   - account owner-only setters and events; fund/withdraw update funded; spent().
   - check(): each reason in order (REVOKED, EXPIRED via time and via validBefore, PAYEE_NOT_ALLOWED incl. empty list, OVER_PER_TX_CAP, OVER_BUDGET after previous spends) and OK.
   - isValidSignature: OK path; wrong signer; digest mismatch (other value or other from); garbage or short signature returns 0xffffffff without reverting.
   - end to end with MockUSDC: 5 USDC transferWithAuthorization (bytes form) from the account succeeds; 20 USDC with perTxCap 10 reverts; after setRevoked(true) a 5 USDC transfer reverts; nonce replay reverts; budget 30 with two payments of 10 then a third of 10 OK and a fourth reverts (budget).
   - factory: owner is msg.sender, leaves delegated.
6. Run the tests until green and give me the summary.
7. Audit the three contracts (Smart Contract mode): list findings by severity and fix anything Medium or above, then re-run tests.
8. Deploy on Arc Testnet: VouchRegistry(issuer = 0x035EE1DF0549647F03D5De8094a676916CbC0DF5) and AgentAccountFactory(usdc = 0x3600000000000000000000000000000000000000). Verify the sources on the explorer if you can.

Report: test summary, audit findings and fixes, deployed addresses with explorer links and deployment tx hashes.
