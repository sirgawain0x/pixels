/**
 * Server-side payment config from process.env.
 * Used for session recording (expected amount, treasury).
 */
import { PAYMENT_NETWORKS, type PaymentChainId } from './payment-constants'

const PAYMENT_CHAIN = process.env.PAYMENT_CHAIN as string | undefined
const PRICE_RAW = process.env.PRICE_PER_MINUTE_USDC as string | undefined
const TREASURY = process.env.TREASURY_ADDRESS as string | undefined

export interface ServerPaymentConfig {
  chainId: number
  usdcAddress: string
  pricePerMinuteUsdc6: bigint
  treasuryAddress: string
  chainLabel: string
}

export const getServerPaymentConfig = (): ServerPaymentConfig | null => {
  const chainId = PAYMENT_CHAIN as PaymentChainId | undefined
  const network = chainId && PAYMENT_NETWORKS[chainId] ? PAYMENT_NETWORKS[chainId] : null
  if (!network || !TREASURY?.startsWith('0x') || !PRICE_RAW) return null
  const pricePerMinuteUsdc6 = BigInt(PRICE_RAW)
  if (pricePerMinuteUsdc6 <= 0n) return null
  return {
    chainId: network.chainId,
    usdcAddress: network.usdcAddress,
    pricePerMinuteUsdc6,
    treasuryAddress: TREASURY,
    chainLabel: network.label,
  }
}
