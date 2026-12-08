Same project as before (Vouch). Session context: contracts/src has VouchRegistry, AgentAccount and AgentAccountFactory, deployed on Arc Testnet. Keep those files and their tests unchanged.

Goal: one-transaction agent setup. Today the human sends 6 transactions: factory.create, USDC.approve, account.fund, ERC-8004 register, ERC-8004 setMetadata("vouch.account", abi.encode(account)), account.setAgentId. Replace them with one transaction plus one off-chain EIP-2612 permit signature.

Rigor: balanced, security first, short plain code, no em dash characters.

Build:
1. contracts/src/AgentAccountV2.sol: identical to AgentAccount (same storage, functions, events, check order, isValidSignature) except the constructor takes two more arguments, `uint256 agentId_` and `uint256 initialFunded`, and sets `agentId` and `funded` from them. Prefer making AgentAccount's constructor reusable over duplicating code if that keeps the deployed AgentAccount unchanged; duplication is acceptable if simpler.
2. contracts/src/AgentAccountFactoryV2.sol(address usdc, address identityRegistry):
   `setup(address signer, AgentAccount.Policy calldata p, bytes32[] calldata delegatedLeaves, string calldata agentURI, uint256 amount, uint256 deadline, uint8 v, bytes32 r, bytes32 s) returns (address account, uint256 agentId)`:
   a. agentId = IdentityRegistry.register(agentURI) (the NFT is minted to the factory; implement IERC721Receiver if the registry uses safe mint).
   b. account = new AgentAccountV2(usdc, msg.sender, signer, p, delegatedLeaves, agentId, amount).
   c. if amount > 0: USDC permit(msg.sender, address(this), amount, deadline, v, r, s) then transferFrom(msg.sender, account, amount). If the permit call reverts because an allowance already exists, fall back to transferFrom (try/catch around permit).
   d. IdentityRegistry.setMetadata(agentId, "vouch.account", abi.encode(account)).
   e. Transfer the NFT to msg.sender (transferFrom(address(this), msg.sender, agentId)).
   f. emit AccountCreated(msg.sender, account, signer) (same event signature as AgentAccountFactory) and AgentSetUp(account, agentId).
   The factory must end the call holding no NFT and no USDC.
   ERC-8004 IdentityRegistry on Arc Testnet: 0x8004A818BFB912233c491871b3d84c89A494BD9e (upgradeable proxy, verified source on https://explorer.testnet.arc.io): register(string) returns (uint256), setMetadata(uint256,string,bytes), getMetadata(uint256,string), ownerOf, transferFrom. Read its verified source to confirm mint and transfer behavior and that metadata survives a transfer.
   Arc USDC 0x3600000000000000000000000000000000000000 is FiatToken v2.2 with EIP-2612 permit (domain name "USDC", version "2").
3. Tests with mocks (MockUSDC with permit, a mock ERC-8004 registry matching the real interface): setup creates the account with owner = caller, signer, policy, leaves, agentId and funded = amount; the human owns the NFT; metadata points to the account; the factory holds nothing; check() and isValidSignature behave as in the AgentAccount tests (reuse a few); setup with amount 0 skips the permit; a bad permit reverts.
4. Run forge test until green. Run a short audit of the two new contracts and fix Medium or above.
5. Deploy AgentAccountFactoryV2(usdc = 0x3600000000000000000000000000000000000000, identityRegistry = 0x8004A818BFB912233c491871b3d84c89A494BD9e) on Arc Testnet and verify the source.

Report: test summary, audit notes, the deployed address and deployment tx hash.
