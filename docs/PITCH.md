# Vouch: spoken pitch and demo script

About 4 minutes. Lines in *italics* are what you do on screen.

## 1. The problem (30 s)

*Landing page.*

AI agents are starting to pay for things on their own. x402 makes that easy: a server answers "402, payment required",
the agent signs a USDC payment, and it gets the resource. But there is a gap. x402 tells you **how** an agent pays,
not **whether it is allowed to**.

Today the agent holds a key, and that key can sign any amount, to anyone, up to the whole balance. One prompt
injection and the wallet is empty. And on the merchant side, a shop that may only sell wine to adults, or a service
that may only serve EU customers, has no way to ask an agent who it is acting for. Circle's agent wallet policies help,
but they run off-chain and only on mainnet.

## 2. What we built (45 s)

*Scroll to "Three checks before any USDC moves", then the Arc Studio tab.*

Vouch is the permission layer for x402 on Arc. Three ideas.

First, **a verified human**. You prove your attributes once with your European digital identity wallet. We keep only
yes or no answers, like "over 18" or "EU region", and we write a salted Merkle root on Arc. No name, no birth date,
no country ever touches the chain.

Second, **an agent with its own smart account**. The human owns it, the agent can only sign for it, and the rules live
in the contract: a cap per payment, a total budget, the merchants it may pay, an expiry, and a kill switch. Every USDC
transfer from that account asks the contract first, through ERC-1271. So the rules hold even if the agent is
compromised, and even if someone skips our server entirely.

Third, **merchants set requirements**. In the x402 offer, a merchant says "this product needs over 18" or "EU only".
Our facilitator, a fork of the x402 reference implementation that we extended, checks the agent's identity, its
human's attestation and the attributes that human delegated, before any money moves.

All three contracts were written, tested, audited and deployed with Arc Studio, straight from its CLI. And we ship a
Shopify plugin, so merchants get this from the store they already run.

## 3. Live demo (2 min 30 s)

### Verify

*Dashboard, Verify with EU wallet, scan the QR with Paradym, accept.*

I start as the human. I sign a free message so the issuer knows I own this address, and I scan the QR with my EU
identity wallet. The wallet only shares my birth date and nationality, and the EU reference verifier checks the
credential. Vouch turns that into two answers: over 18, yes; EU region, no, my nationality is outside the EU. Those
answers are salted, hashed into a Merkle tree, and only the root is written to the VouchRegistry contract on Arc.
You can see the transaction here.

### Vouch for an agent

*Agent card: signer address, 10 per payment, 30 budget, 10 USDC, both attributes, Create agent. Point at the signing
guide card while MetaMask opens.*

Now I vouch for my agent. I give it a cap of 10 USDC per payment, a budget of 30, one merchant, and I lend it both
attributes. Vouch tells me exactly what I am signing. First a free permit: it lets our factory move exactly 10 USDC
into the new account. Then one transaction. In that single transaction the factory registers the agent in ERC-8004,
the identity standard already live on Arc, deploys its smart account with my rules, funds it, links the identity to
the account, and hands me the identity NFT. The agent now has a pass: its account, its rules, and the attributes I lent it.

### Hand the pass to the agent

*Copy agent bundle, switch to Claude Desktop, paste it with "Here is your Vouch agent."*

My agent here is Claude, connected to Vouch through an MCP server. I hand it its bundle: the account address, its
agent id, and the proofs for the attributes I delegated. Notice what Claude does not get: the signing key never
enters the chat. Claude only has tools.

### Pay

*Claude: "What can you buy?", then "Buy me the Pinot Noir." Then the Shopify admin order.*

Claude lists the offers, with their price and what each merchant requires. I ask for the Pinot Noir. The Shopify
store answers 402: 4.50 USDC, over 18 required. The agent signs a USDC transfer on behalf of its account and attaches
its over 18 proof. Our facilitator checks the policy, the ERC-8004 identity, my attestation and the proof, then settles.
USDC asks the agent's account whether the signature is valid, the contract checks the rules, and the payment lands in
one block. In Shopify the order is marked paid, with the Arc transaction in its note.

### Refusals

*Claude: "Buy the EU travel eSIM."*

Now the eSIM. This merchant requires EU region, and my credential says otherwise. Refused, missing attribute, and
nothing moved on-chain.

*Claude: "Get the EU full report for 20 USDC."*

The full report costs 20 USDC. My rule says 10 per payment. Refused, over the per transaction cap. This is not the AI
being careful: the contract would refuse it anyway.

*Dashboard: take back Over 18 with the cross, then Claude: "Buy the Pinot Noir again."*

I can change my mind at any time. I take back over 18 from this agent, one transaction, and the same wine is now refused.

*Dashboard: Revoke, then Claude: "Buy a postcard."*

And if something feels wrong, one click and the agent is off. Revoked, for every merchant, in the next block.

### Close

*Restore, then show the Activity timeline.*

Every payment and every refusal is here, with its exact reason. The human stays in control, the merchant knows who it
is selling to, and the agent still pays on its own.

x402 says how an agent pays. Vouch says whether it may.

## Likely questions

- **What if your facilitator lies?** It cannot move money outside the policy: the agent's account checks every
  transfer on-chain. We showed a direct call to USDC, skipping the facilitator, being reverted.
- **What does Vouch control?** Only attestations. We cannot move funds, change rules or act for an agent.
- **What is on-chain about me?** A salted root and the agent's public rules. No personal data.
- **Why not Safe or Circle policies?** Safe7579 is not documented on Arc; Circle agent wallet policies are off-chain
  and mainnet only. Vouch works with the standard x402 exact scheme and Arc's own USDC.
