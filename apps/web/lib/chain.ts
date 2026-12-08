import { createPublicClient, createWalletClient, custom, defineChain, http, type Address, type Hash } from 'viem'
import { ARC } from '@vouch/core'

export const arc = defineChain({
  id: ARC.chainId,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: { default: { http: [ARC.rpc] } },
  blockExplorers: { default: { name: 'Arc Explorer', url: ARC.explorer } },
  testnet: true,
})

export const publicClient = createPublicClient({ chain: arc, transport: http() })

export const txUrl = (hash: string) => `${ARC.explorer}/tx/${hash}`
export const addressUrl = (address: string) => `${ARC.explorer}/address/${address}`
export const agentUrl = (agentId: string) => `${ARC.explorer}/token/${ARC.erc8004}/instance/${agentId}`

export function wallet() {
  if (!window.ethereum) throw new Error('No browser wallet found. Install MetaMask.')
  return createWalletClient({ chain: arc, transport: custom(window.ethereum) })
}

/** Ask for an account, then make sure the wallet is on Arc Testnet (added if unknown). */
export async function connect(): Promise<Address> {
  const w = wallet()
  const [address] = await w.requestAddresses()
  try {
    await w.switchChain({ id: arc.id })
  } catch {
    await w.addChain({ chain: arc })
    await w.switchChain({ id: arc.id })
  }
  return address
}

/** Wait for a sent transaction and fail loudly if it reverted. */
export async function confirm(hash: Hash) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash })
  if (receipt.status !== 'success') throw new Error(`Transaction reverted: ${hash}`)
  return receipt
}

/** Short, readable error text from a viem or wallet error. */
export function errorText(e: unknown): string {
  const err = e as { shortMessage?: string; message?: string }
  return err.shortMessage ?? err.message ?? String(e)
}
