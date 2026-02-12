import { HeadContent, Scripts, createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { QueryClientProvider, QueryClient } from '@tanstack/react-query'
import { createContext, useEffect, useState } from 'react'
import { createConfig, http, WagmiProvider } from 'wagmi'
import { base, baseSepolia } from 'wagmi/chains'
import type { Config } from 'wagmi'

import Header from '../components/Header'
import { hasReownProjectId } from '../lib/appkit-config'

import appCss from '../styles.css?url'

export const WagmiReadyContext = createContext(false)

/** Fallback config so WagmiProvider is always present (avoids useConfig errors during SSR or before Reown loads). */
const fallbackWagmiConfig = createConfig({
  chains: [baseSepolia, base],
  transports: {
    [baseSepolia.id]: http(),
    [base.id]: http(),
  },
})

export interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'TanStack Start Starter',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      // Reown AppKit modal font: preload with correct as/type/crossOrigin to avoid console warning
      ...(hasReownProjectId
        ? [
            {
              rel: 'preload' as const,
              href: 'https://fonts.reown.com/KHTeka-Medium.woff2',
              as: 'font' as const,
              type: 'font/woff2' as const,
              crossOrigin: 'anonymous' as const,
            },
          ]
        : []),
    ],
  }),

  component: RootComponent,
  notFoundComponent: DefaultNotFound,
})

function ClientWagmiWrapper({ children }: { children: React.ReactNode }) {
  const [wagmiConfig, setWagmiConfig] = useState<Config | null>(null)

  useEffect(() => {
    if (!hasReownProjectId) return
    import('@/lib/appkit-client').then((m) => {
      if (m.wagmiConfig) setWagmiConfig(m.wagmiConfig)
    })
  }, [])

  return (
    <WagmiReadyContext.Provider value={Boolean(wagmiConfig)}>
      <WagmiProvider config={wagmiConfig ?? fallbackWagmiConfig}>
        {children}
      </WagmiProvider>
    </WagmiReadyContext.Provider>
  )
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext()

  const content = (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )

  return (
    <QueryClientProvider client={queryClient}>
      <ClientWagmiWrapper>{content}</ClientWagmiWrapper>
    </QueryClientProvider>
  )
}

function DefaultNotFound() {
  return (
    <div className="p-2">
      <div className="p-4 bg-gray-600/10 rounded-lg">
        <h1 className="text-2xl font-bold">404 - Not Found</h1>
        <p className="text-gray-500">
          The page you are looking for does not exist.
        </p>
      </div>
    </div>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Header />
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
