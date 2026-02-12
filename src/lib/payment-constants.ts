/**
 * Shared payment network constants (Base Sepolia and Base mainnet).
 * Used by client payment-config and server session/billing logic.
 */
export const PAYMENT_NETWORKS = {
  baseSepolia: {
    chainId: 84532,
    usdcAddress: '0x036CbD53842c5426634e7929541eC2318f3dCF7e' as const,
    label: 'Base Sepolia',
  },
  base: {
    chainId: 8453,
    usdcAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' as const,
    label: 'Base',
  },
} as const

export type PaymentChainId = keyof typeof PAYMENT_NETWORKS
