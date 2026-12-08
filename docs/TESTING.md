# Testing

## Automated (no network, no USDC)

```bash
npm install
npm test                                  # vitest: core, facilitator, agent, merchant, issuer, shopify
cd contracts && forge install foundry-rs/forge-std --no-git && forge test   # 75 Foundry tests
npm run build -w @vouch/web               # dashboard build
```

Typecheck one app: `npx tsc -p apps/<app> --noEmit` (check the exit code).

## Local services against Arc Testnet

1. `.env` at the root holds the role keys (`HUMAN`, `AGENT`, `AGENT_NODELEG`, `MERCHANT`, `FACILITATOR`, `ISSUER`),
   `VOUCH_REGISTRY`, `AGENT_FACTORY`, `SHOPIFY_SHOP`, `SHOPIFY_ADMIN_TOKEN`. See `.env.example`.
2. `apps/web/.env.local` holds the `NEXT_PUBLIC_*` values (see `apps/web/README.md`).
3. `scripts/dev.sh` starts facilitator :4020, merchant :4021, issuer :4022, shopify :4023, web :3000. Logs in `.run/`.
   `scripts/dev.sh stop` stops them.
4. Health: `curl localhost:4020/health` (and 4021, 4022, 4023).

## CLI flow (spends a little testnet USDC, recoverable from the merchant wallet)

```bash
npm run setup -w @vouch/agent             # attestation, two agent accounts, funding, ERC-8004
npm run pay -w @vouch/agent -- http://localhost:4021/api/brief                    # paid
npm run pay -w @vouch/agent -- http://localhost:4021/api/report                   # OVER_PER_TX_CAP
npm run pay -w @vouch/agent -- "http://localhost:4023/x402/buy?variant=<wine>" --as AGENT_NODELEG   # MISSING_ATTRIBUTE
npm run setup -w @vouch/agent -- revoke AGENT                                     # then pay: REVOKED
npm run bypass -w @vouch/agent -- 1 --send                                        # reverts on-chain
npm run setup -w @vouch/agent -- restore AGENT
npm run setup -w @vouch/agent -- topup AGENT 5                                    # refill before a replay
```

`scripts/demo.sh` runs these scenes in order (`PAUSE=1` waits for Enter between scenes).

## Dashboard (manual, MetaMask on Arc Testnet)

Use a different wallet than `HUMAN_ADDRESS`: one human has one attestation root, so verifying the CLI human again
from the dashboard voids the CLI bundles (the dashboard then shows the attestation as Outdated).


1. Open `http://localhost:3000/app`, connect. Vouch adds Arc Testnet (chain 5042002) if needed.
2. Verify with EU wallet. In mock mode the issuer verifies after 3 s (labelled demo). Sign the attestation message.
3. Agent card: paste a signer address (for example `AGENT_ADDRESS`), keep 10 / 30 / 24 h, pick the attributes,
   Create account, Fund (2 USDC is enough), Register identity.
4. Revoke, then Restore. The status line changes within a few seconds.
5. Copy agent bundle: JSON with the account, agentId and only the delegated disclosures.
6. Activity card shows paid and refused payments from the facilitator.

Expected refusal reasons: `OVER_PER_TX_CAP`, `OVER_BUDGET`, `PAYEE_NOT_ALLOWED`, `REVOKED`, `EXPIRED`,
`MISSING_ATTRIBUTE`, `NOT_ATTESTED`, `IDENTITY_MISMATCH` (SPEC.md).
