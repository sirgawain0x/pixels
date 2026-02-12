/**
 * Reown AppKit + Wagmi adapter. Import only on the client (e.g. dynamic import in a client-only wrapper).
 */
import { createAppKit } from '@reown/appkit/react'
import type { AppKitOptions } from '@reown/appkit/react'
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import { base, baseSepolia } from '@reown/appkit/networks'

import { hasReownProjectId, metadata } from './appkit-config'

const projectId = import.meta.env.VITE_REOWN_PROJECT_ID as string | undefined
const networks = [baseSepolia, base] as AppKitOptions['networks']

export const wagmiAdapter = hasReownProjectId && projectId
  ? new WagmiAdapter({
      networks,
      projectId,
      ssr: true,
    })
  : null

if (wagmiAdapter) {
  createAppKit({
    adapters: [wagmiAdapter],
    networks,
    projectId: projectId!,
    metadata,
    features: {
      analytics: true,
      email: true,
      onramp: true,
      swaps: true,
      socials: [
        'google',
        'x',
        'github',
        'discord',
        'apple',
        'facebook',
        'farcaster',
      ],
      emailShowWallets: true,
    },
    allWallets: 'HIDE',
  })
}

export const wagmiConfig = wagmiAdapter?.wagmiConfig ?? null
