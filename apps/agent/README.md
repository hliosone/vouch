# @vouch/agent

Agent client and human-side setup CLI for Vouch on Arc Testnet.

- `src/signer.ts`: x402 `ClientEvmSigner` whose address is the AgentAccount. The agent key signs the USDC
  TransferWithAuthorization (`from` = account) and the result is wrapped with `wrapSignature` for ERC-1271.
- `src/extension.ts`: x402 client extension `vouch` that adds `{ agentId, disclosures }` to the payment payload. Only
  the attributes the chosen `accepts[].extra.vouch` requires are disclosed.
- `src/pay.ts`: pays one x402 URL as an agent and prints the status, the vouch reason if refused, and the tx link.
- `src/setup.ts`: what the human does once (the dashboard does the same in the UI): get an attestation from the issuer,
  then for `AGENT` (over18 + region) and `AGENT_NODELEG` (region only) create the AgentAccount, fund it, register it on
  ERC-8004 and write `.vouch/agents/<ROLE>.json`. Also revokes and restores an agent.

## Run

```sh
npm run setup -w @vouch/agent                    # sends real transactions with HUMAN_PK, issuer must be running
npm run setup -w @vouch/agent -- revoke AGENT
npm run setup -w @vouch/agent -- restore AGENT
npm run pay -w @vouch/agent -- http://localhost:4021/api/brief [--as AGENT|AGENT_NODELEG]
npx vitest run apps/agent
```

Setup is safe to rerun: it reuses a still valid attestation (`.vouch/attestation.json`, it holds the salts) and an
account from an existing bundle, and skips funding or registration already done.

Policy per account: 10 USDC per payment, 30 USDC budget, expires in 24 h, payee `MERCHANT_ADDRESS` only.

## Env (root `.env`)

- `HUMAN_PK`: setup signer (owner of the accounts and of the ERC-8004 NFTs)
- `AGENT_PK`, `AGENT_NODELEG_PK`: used by `pay`; `AGENT_ADDRESS`, `AGENT_NODELEG_ADDRESS`: account signers
- `MERCHANT_ADDRESS`: the only allowed payee
- `VOUCH_REGISTRY`, `AGENT_FACTORY`: deployed contracts
- `ISSUER_URL`: default `http://localhost:4022`
- `AGENT_FUND_USDC` (default 15), `AGENT_NODELEG_FUND_USDC` (default 2): USDC moved into each account
- `ARC_RPC_URL`: optional RPC override

`.vouch/` holds disclosures with their salts: keep it out of git.
