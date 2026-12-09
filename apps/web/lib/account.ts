// AgentAccount actions from the human's wallet. Every write waits for its receipt before the next one.
import { encodeAbiParameters, erc20Abi, parseEventLogs, parseSignature, parseUnits, type Address, type Hex } from 'viem'
import { ARC, ERC8004_ACCOUNT_KEY, USDC_DOMAIN, agentAccountAbi, erc8004Abi, factoryAbi, factoryV2Abi, permitTypes, type AgentBundle, type Disclosure } from '@vouch/core'
import { arc, confirm, publicClient, wallet } from './chain'
import { config } from './config'

const usdc = (amount: string) => parseUnits(amount, 6)

export type PolicyInput = { perTxCap: string; budget: string; expiryHours: string; payees: Address[] }

export async function createAccount(human: Address, signer: Address, p: PolicyInput, leaves: Hex[]): Promise<Address> {
  if (!config.factory) throw new Error('NEXT_PUBLIC_AGENT_FACTORY is not set')
  const expiresAt = BigInt(Math.floor(Date.now() / 1000) + Number(p.expiryHours) * 3600)
  const policy = { perTxCap: usdc(p.perTxCap), budget: usdc(p.budget), expiresAt, payees: p.payees }
  const hash = await wallet().writeContract({
    account: human,
    chain: arc,
    address: config.factory,
    abi: factoryAbi,
    functionName: 'create',
    args: [signer, policy, leaves],
  })
  const receipt = await confirm(hash)
  const [log] = parseEventLogs({ abi: factoryAbi, eventName: 'AccountCreated', logs: receipt.logs })
  if (!log) throw new Error('AccountCreated event not found')
  return log.args.account
}

const noncesAbi = [{ type: 'function', name: 'nonces', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] }] as const

/**
 * One-transaction setup through AgentAccountFactoryV2 (same flow as apps/agent/src/quick-setup.ts): a free EIP-2612
 * permit signature for the funding amount, then setup() creates, funds and registers the account in ERC-8004.
 */
export async function setupAgent(human: Address, signer: Address, p: PolicyInput, leaves: Hex[], amount: string, onStep?: (i: number) => void): Promise<{ account: Address; agentId: string }> {
  if (!config.factoryV2) throw new Error('NEXT_PUBLIC_AGENT_FACTORY_V2 is not set')
  const factory = config.factoryV2
  const value = usdc(amount)
  const now = Math.floor(Date.now() / 1000)
  const deadline = BigInt(now + 900)
  const expiresAt = BigInt(now + Number(p.expiryHours) * 3600)
  const policy = { perTxCap: usdc(p.perTxCap), budget: usdc(p.budget), expiresAt, payees: p.payees }
  const w = wallet()
  const nonce = await publicClient.readContract({ address: ARC.usdc, abi: noncesAbi, functionName: 'nonces', args: [human] })
  onStep?.(0)
  const sig = parseSignature(
    await w.signTypedData({ account: human, domain: USDC_DOMAIN, types: permitTypes, primaryType: 'Permit', message: { owner: human, spender: factory, value, nonce, deadline } }),
  )
  const v = sig.v !== undefined ? Number(sig.v) : sig.yParity + 27
  // The account address is only known inside setup(), so the card holds a name; the factory's "vouch.account" metadata binds it.
  const uri = `data:application/json;base64,${btoa(JSON.stringify({ name: 'Vouch agent' }))}`
  onStep?.(1)
  const hash = await w.writeContract({
    account: human,
    chain: arc,
    address: factory,
    abi: factoryV2Abi,
    functionName: 'setup',
    args: [signer, policy, leaves, uri, value, deadline, v, sig.r, sig.s],
  })
  const receipt = await confirm(hash)
  const [log] = parseEventLogs({ abi: factoryV2Abi, eventName: 'AgentSetUp', logs: receipt.logs })
  if (!log) throw new Error('AgentSetUp event not found')
  return { account: log.args.account, agentId: log.args.agentId.toString() }
}

/**
 * ERC-20 funding needs an allowance, then fund() pulls it. When the allowance is short we approve up to `approveUpTo`
 * (the budget), so later top-ups are a single transaction.
 */
export async function fundAccount(human: Address, account: Address, amount: string, approveUpTo = 0n, onStep?: (i: number) => void) {
  const value = usdc(amount)
  const w = wallet()
  const allowance = await publicClient.readContract({ address: ARC.usdc, abi: erc20Abi, functionName: 'allowance', args: [human, account] })
  let step = 0
  if (allowance < value) {
    const approve = approveUpTo > value ? approveUpTo : value
    onStep?.(step++)
    await confirm(await w.writeContract({ account: human, chain: arc, address: ARC.usdc, abi: erc20Abi, functionName: 'approve', args: [account, approve] }))
  }
  onStep?.(step)
  await confirm(await w.writeContract({ account: human, chain: arc, address: account, abi: agentAccountAbi, functionName: 'fund', args: [value] }))
}

/** Whether fundAccount will ask for an approve first, so the UI can list the steps before calling it. */
export async function needsApproval(human: Address, account: Address, amount: string): Promise<boolean> {
  const allowance = await publicClient.readContract({ address: ARC.usdc, abi: erc20Abi, functionName: 'allowance', args: [human, account] })
  return allowance < usdc(amount)
}

/** ERC-8004: register (the NFT goes to the human), link the account in metadata, then store the id on the account. */
export async function registerIdentity(human: Address, account: Address): Promise<string> {
  const w = wallet()
  const card = { type: 'vouch-agent', account }
  const uri = `data:application/json;base64,${btoa(JSON.stringify(card))}`
  const receipt = await confirm(await w.writeContract({ account: human, chain: arc, address: ARC.erc8004, abi: erc8004Abi, functionName: 'register', args: [uri] }))
  const [log] = parseEventLogs({ abi: erc8004Abi, eventName: 'Registered', logs: receipt.logs })
  if (!log) throw new Error('Registered event not found')
  const agentId = log.args.agentId
  const value = encodeAbiParameters([{ type: 'address' }], [account])
  await confirm(await w.writeContract({ account: human, chain: arc, address: ARC.erc8004, abi: erc8004Abi, functionName: 'setMetadata', args: [agentId, ERC8004_ACCOUNT_KEY, value] }))
  await confirm(await w.writeContract({ account: human, chain: arc, address: account, abi: agentAccountAbi, functionName: 'setAgentId', args: [agentId] }))
  return agentId.toString()
}

/** After a new attestation the root changes, so the account must hold the new leaves of the same attributes. */
export async function delegateLeaves(human: Address, account: Address, leaves: Hex[], onStep?: (i: number) => void) {
  const w = wallet()
  for (const [i, leaf] of leaves.entries()) {
    onStep?.(i)
    await confirm(await w.writeContract({ account: human, chain: arc, address: account, abi: agentAccountAbi, functionName: 'setDelegated', args: [leaf, true] }))
  }
}

/** Gives or takes back one attribute: the account only accepts disclosures whose leaf it holds. */
export async function setDelegation(human: Address, account: Address, leaf: Hex, on: boolean, onStep?: (i: number) => void) {
  onStep?.(0)
  await confirm(await wallet().writeContract({ account: human, chain: arc, address: account, abi: agentAccountAbi, functionName: 'setDelegated', args: [leaf, on] }))
}

/** Replaces the whole policy; expiry restarts from now. Owner only, one transaction. */
export async function updatePolicy(human: Address, account: Address, p: PolicyInput, onStep?: (i: number) => void) {
  const expiresAt = BigInt(Math.floor(Date.now() / 1000) + Number(p.expiryHours) * 3600)
  const policy = { perTxCap: usdc(p.perTxCap), budget: usdc(p.budget), expiresAt, payees: p.payees }
  onStep?.(0)
  await confirm(await wallet().writeContract({ account: human, chain: arc, address: account, abi: agentAccountAbi, functionName: 'setPolicy', args: [policy] }))
}

/** Sends USDC from the account back to the human. */
export async function withdrawFunds(human: Address, account: Address, amount: string, onStep?: (i: number) => void) {
  onStep?.(0)
  await confirm(await wallet().writeContract({ account: human, chain: arc, address: account, abi: agentAccountAbi, functionName: 'withdraw', args: [usdc(amount)] }))
}

export async function setRevoked(human: Address, account: Address, on: boolean, onStep?: (i: number) => void) {
  onStep?.(0)
  await confirm(await wallet().writeContract({ account: human, chain: arc, address: account, abi: agentAccountAbi, functionName: 'setRevoked', args: [on] }))
}

export type AccountState = {
  signer: Address
  balance: bigint
  spent: bigint
  budget: bigint
  perTxCap: bigint
  expiresAt: bigint
  revoked: boolean
  agentId: string
  delegatedKeys: string[]
  payees: readonly Address[]
}

/** Reads the account from chain. `delegatedKeys` are the attributes whose leaf the account actually holds. */
export async function readAccount(account: Address, leaves: Record<string, Hex>): Promise<AccountState> {
  const read = <F extends 'signer' | 'spent' | 'policy' | 'revoked' | 'agentId'>(functionName: F) =>
    publicClient.readContract({ address: account, abi: agentAccountAbi, functionName })
  const [signer, spent, policy, revoked, agentId, balance] = await Promise.all([
    read('signer'),
    read('spent'),
    read('policy'),
    read('revoked'),
    read('agentId'),
    publicClient.readContract({ address: ARC.usdc, abi: erc20Abi, functionName: 'balanceOf', args: [account] }),
  ])
  const entries = Object.entries(leaves)
  const flags = await Promise.all(entries.map(([, leaf]) => publicClient.readContract({ address: account, abi: agentAccountAbi, functionName: 'delegated', args: [leaf] })))
  const delegatedKeys = entries.filter((_, i) => flags[i]).map(([k]) => k)
  return { signer, balance, spent, budget: policy.budget, perTxCap: policy.perTxCap, expiresAt: policy.expiresAt, revoked, agentId: agentId.toString(), delegatedKeys, payees: policy.payees }
}

export function agentBundle(account: Address, s: AccountState, disclosures: Disclosure[]): AgentBundle {
  return { account, agentId: s.agentId, signer: s.signer, disclosures: disclosures.filter((d) => s.delegatedKeys.includes(d.key)) }
}
