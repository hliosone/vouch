# Contracts

Written, tested (75 Foundry tests), audited and deployed by Arc Studio through its CLI
(`arc-studio run --prompt-file scripts/arc-studio/contracts.prompt.md --file SPEC.md --file packages/core/src/index.ts`,
session `vouch-contracts`, app "Vouch AI Agent Permissions"), then pulled with `arc-studio pull`.

| Contract | Arc Testnet address |
|---|---|
| VouchRegistry (issuer `0x035EE1DF0549647F03D5De8094a676916CbC0DF5`) | [0xa513734e1413cac19ecbdb4bc4a2d71dfee47dac](https://explorer.testnet.arc.io/address/0xa513734e1413cac19ecbdb4bc4a2d71dfee47dac) |
| AgentAccountFactory (usdc `0x3600...0000`) | [0x6a0cd6ded952d73f5026f4eb6cb2cfef6d8b944a](https://explorer.testnet.arc.io/address/0x6a0cd6ded952d73f5026f4eb6cb2cfef6d8b944a) |
| AgentAccountFactoryV2 (one-transaction setup) | [0x002ab49488807155eaf96ed1703a20f0b052b5d9](https://explorer.testnet.arc.io/address/0x002ab49488807155eaf96ed1703a20f0b052b5d9) |

`AgentAccountFactoryV2.setup` replaces six human transactions (create, approve, fund, ERC-8004 register, metadata,
link) with one transaction plus a free EIP-2612 permit signature. It deploys `AgentAccountV2`, which only adds
`agentId` and `funded` to the constructor. Also written, tested (94 tests in total), audited and deployed by Arc Studio.

Audit note (accepted design limit): `isValidSignature` enforces the agent key and the spending policy on-chain.
Merchant attribute requirements (over18, region) are enforced by the facilitator before settlement, so a payment
sent straight to USDC still respects the owner's policy but is not an x402 purchase the merchant serves.

Run: `npm install` at the root, then `cd contracts && forge install foundry-rs/forge-std --no-git && forge test`.
