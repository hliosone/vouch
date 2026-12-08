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

## Dashboard run (MetaMask, human 0x98Cc...6054)

Same flow from the web dashboard, signed in MetaMask. The agent's ERC-8004 id is 898445.

| Step | What it does | Transaction |
|---|---|---|
| Attestation request | The human signs a free message; the issuer writes the salted root (issuer pays gas) | [0x9656...c227](https://explorer.testnet.arc.io/tx/0x96566c2b181c19f0f40698652c39de87358788cdb17ef4475ac670a39be5c227) |
| Create account | Factory deploys the AgentAccount with its policy and delegated leaves | [0xb959...9f35](https://explorer.testnet.arc.io/tx/0xb9596043c3a9b341e292ce9a8fde88bee1a675aa4bf3bc8e45dc9b58d8dc9f35) |
| Approve | Lets the account pull 2 USDC from the human | [0x8a0e...a1](https://explorer.testnet.arc.io/tx/0x8a0eb4a544e0c94b4338ddfbe902306adbfb0807967ba855410c5e95d7898aa1) |
| Fund | The account pulls 2 USDC and records them as its budget base | [0xcfaa...395e](https://explorer.testnet.arc.io/tx/0xcfaa28aabe76526ee19b8de0c23e28e8506fcce40b8d554f1bb33b1c9688395e) |
| ERC-8004 register | Mints the agent identity NFT to the human | [0x6cac...e82e](https://explorer.testnet.arc.io/tx/0x6cacaa81d10cf0274ec6d89a7ce6132474076e381f0dfd16618ee64a9b3ee82e) |
| ERC-8004 metadata | Points the identity at the account ("vouch.account") | [0x0162...1f85](https://explorer.testnet.arc.io/tx/0x0162df34145447bc6d2cf1b5c6cc2c0dc114a0e9803ed15e1b6d6b96f2131f85) |
| Link account | The account records its agentId, closing the loop | [0xd169...623c](https://explorer.testnet.arc.io/tx/0xd16914f37e6600ddd0bfdc8205b17cec87ea9a901f752dcf8b0fae000642623c) |
| Revoke, then restore | One click each | [0xa25e...503f](https://explorer.testnet.arc.io/tx/0xa25e44f4116588a55cc95ce3eb2849ca20b39445e3efd4a2294d7865a6c0503f), [0x72e1...3b48](https://explorer.testnet.arc.io/tx/0x72e10e0e383fc479bb5171f9dd0b115f39ffb832b84bf9daa009026f77923b48) |
| Agent buys a postcard on Shopify with the copied bundle | Paid over x402, order #1013 | [0xfae1...2135](https://explorer.testnet.arc.io/tx/0xfae16042ef57cfd154c56a09de15dfda6432529eaffe05e1d277a078b6a82135) |

## One-transaction setup (AgentAccountFactoryV2)

| Step | Result | Transaction |
|---|---|---|
| `setup()`: ERC-8004 register, account deploy, 0.01 USDC funding by permit, metadata, NFT to the human | one transaction, agent #898446 | [0xcecb...9a64](https://explorer.testnet.arc.io/tx/0xcecba9147f5f0180d8325d22db1c45bcfc09c37a43e7f1225aa95a7362779a64) |
| That account buys the 18+ wine with region only delegated | refused MISSING_ATTRIBUTE (identity and attestation passed) | none |

## Real EUDI credential (Paradym wallet)

A test PID (SD-JWT VC, `urn:eudi:pid:1`) was issued to a Paradym wallet by `scripts/test-pid-issuer` (OpenID4VCI,
own test CA). It was presented over OpenID4VP and verified by the EU reference verifier (verifier-backend.eudiw.dev),
which trusted that CA through `issuer_chain`. Nationality was outside the EU.

| Step | Result | Transaction |
|---|---|---|
| Attestation from the verified PID (over18 = true, region = NON_EU) | attested | [0x02a7...d040](https://explorer.testnet.arc.io/tx/0x02a74eda47b0ab48c3421180116813ed04ac15bc97c5d62f91202e589958d040) |
| Agent #898445 buys the EU-only eSIM | refused MISSING_ATTRIBUTE | none |
| Same agent buys the 18+ wine | paid, Shopify order #1014 | [0xc481...294f](https://explorer.testnet.arc.io/tx/0xc4811a5a9d6cbc8acae96fe00e22d32e2c66ef435fcc7e900da035ed8599294f) |
