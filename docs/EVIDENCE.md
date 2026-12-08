# Evidence on Arc Testnet

Live run of 2026-12-08, all on Arc Testnet (chain 5042002). Issuer in mock identity mode (DEMO).

| Step | Result | Transaction |
|---|---|---|
| Attestation root written by the issuer | done | [0xd2fc...0b03](https://explorer.testnet.arc.io/tx/0xd2fcf0308cf8500375888d59691c0caabdd726452827ef5cc80c2504e06a0b03) |
| AGENT account created (10 per payment, 30 budget, 24 h, over18 + region delegated) | done | [0xc3a0...54e4](https://explorer.testnet.arc.io/tx/0xc3a07625515ca5309258193502d8a5201f94708c8661f3f320d86118dfda54e4) |
| AGENT funded with 10 USDC | done | [0xb9c1...00e0](https://explorer.testnet.arc.io/tx/0xb9c1a10a28195f3db906fa20c66180963df97e721b8ead19bb7c172b4c1100e0) |
| AGENT registered in ERC-8004 (agentId 898443) | done | [0x0804...b314](https://explorer.testnet.arc.io/tx/0x08043b2c7d2c6fd41e04f95db3a6a2d1543dc8237766b394c8ed5f94e16eb314) |
| AGENT_NODELEG account created (region only) | done | [0x4361...5da4](https://explorer.testnet.arc.io/tx/0x43618ff94979de0b619fc918197d61928bc7c8e5cd3f14608a5d437765b85da4) |
| x402 payment of 5 USDC for /api/brief (region EU required) | paid | [0xb977...a4f5](https://explorer.testnet.arc.io/tx/0xb977de1a42c14d27a84c5d882e0250f4f532bbf446f550fa818d69160715a4f5) |
| x402 payment of 20 USDC for /api/report | refused OVER_PER_TX_CAP, no transaction | none |
| Shopify wine (over18 required), AGENT_NODELEG | refused MISSING_ATTRIBUTE, no transaction | none |
| Shopify wine, AGENT: order #1011 marked paid | paid | [0xe44f...a637](https://explorer.testnet.arc.io/tx/0xe44fae66bf75c6861607b4c3f2d09b11781c3566e0a137fbc88a38011e62a637) |
| Human revokes AGENT | done | [0x4720...bb12](https://explorer.testnet.arc.io/tx/0x4720bb99360207f1d3497d652ff94f9d507a52d5150f15bf5b5e2881abbbbb12) |
| Shopify postcard after revocation | refused REVOKED, no transaction | none |
| Agent submits straight to USDC, no facilitator | reverted on-chain "FiatTokenV2: invalid signature" | [0xaeb8...a5f](https://explorer.testnet.arc.io/tx/0xaeb866c4fccee02a4bffe03f64a517c5dc83ded261eb5fdee7ff31d2efc2da5f) |

Contracts: VouchRegistry [0xa513...7dac](https://explorer.testnet.arc.io/address/0xa513734e1413cac19ecbdb4bc4a2d71dfee47dac),
AgentAccountFactory [0x6a0c...944a](https://explorer.testnet.arc.io/address/0x6a0cd6ded952d73f5026f4eb6cb2cfef6d8b944a).
