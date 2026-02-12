/**
 * Reown AppKit – env and flags only. Safe to import in SSR.
 * Adapter and createAppKit live in appkit-client.ts (client-only).
 */
const projectId = import.meta.env.VITE_REOWN_PROJECT_ID as string | undefined

export const hasReownProjectId = Boolean(projectId)

const origin =
  typeof window !== 'undefined' ? window.location.origin : 'https://localhost:3000'

export const metadata = {
  name: 'Creative Pixels',
  description: 'Creative Pixels',
  url: origin,
  icons: ['https://avatars.githubusercontent.com/u/179229932'],
}
