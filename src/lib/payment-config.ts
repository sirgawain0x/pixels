/**
 * Client-side payment config from env.
 * Used for USDC transfer UI and chain/amount display.
 */
import { PAYMENT_NETWORKS, type PaymentChainId } from './payment-constants'

const PAYMENT_CHAIN = import.meta.env.VITE_PAYMENT_CHAIN as string | undefined
const PRICE_RAW = import.meta.env.VITE_PRICE_PER_MINUTE_USDC as string | undefined
const TREASURY = import.meta.env.VITE_TREASURY_ADDRESS as string | undefined

const chainId = PAYMENT_CHAIN as PaymentChainId | undefined
const network = chainId && PAYMENT_NETWORKS[chainId] ? PAYMENT_NETWORKS[chainId] : null

export interface PaymentConfig {
  chainId: number
  usdcAddress: `0x${string}`
  pricePerMinuteUsdc6: bigint
  treasuryAddress: `0x${string}`
  chainLabel: string
}

export const getPaymentConfig = (): PaymentConfig | null => {
  if (!network || !TREASURY?.startsWith('0x') || !PRICE_RAW) return null
  const pricePerMinuteUsdc6 = BigInt(PRICE_RAW)
  if (pricePerMinuteUsdc6 <= 0n) return null
  return {
    chainId: network.chainId,
    usdcAddress: network.usdcAddress as `0x${string}`,
    pricePerMinuteUsdc6,
    treasuryAddress: TREASURY as `0x${string}`,
    chainLabel: network.label,
  }
}

export const hasPaymentConfig = (): boolean => Boolean(getPaymentConfig())
