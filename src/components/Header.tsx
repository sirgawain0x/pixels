import { Link } from '@tanstack/react-router'
import { useAppKit } from '@reown/appkit/react'
import { useContext, useState } from 'react'
import {
  ArrowLeftRight,
  Banknote,
  ChevronDown,
  ChevronRight,
  Copy,
  Home,
  LogOut,
  Menu,
  Network,
  SquareFunction,
  StickyNote,
  X,
} from 'lucide-react'
import { formatUnits } from 'viem'
import { useAccount, useBalance, useChainId, useDisconnect } from 'wagmi'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { WagmiReadyContext } from '@/routes/__root'
import { hasReownProjectId } from '@/lib/appkit-config'
import { PAYMENT_NETWORKS } from '@/lib/payment-constants'

const USDC_DECIMALS = 6

const USDC_ADDRESS_BY_CHAIN_ID: Record<number, `0x${string}`> = {
  [PAYMENT_NETWORKS.baseSepolia.chainId]: PAYMENT_NETWORKS.baseSepolia.usdcAddress,
  [PAYMENT_NETWORKS.base.chainId]: PAYMENT_NETWORKS.base.usdcAddress,
}

const truncateAddress = (address: string): string => {
  if (address.length <= 10) return address
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

function WalletSection(): React.ReactElement {
  const { address, isConnected } = useAccount()
  const chainId = useChainId()
  const usdcAddress = USDC_ADDRESS_BY_CHAIN_ID[chainId]
  const { data: usdcBalance } = useBalance({
    address: address ?? undefined,
    token: usdcAddress,
    query: {
      enabled: Boolean(isConnected && address && usdcAddress),
    },
  })
  const { disconnect } = useDisconnect()
  const { open } = useAppKit()

  const handleDisconnect = (): void => {
    disconnect()
  }

  const handleOpenOnramp = (): void => {
    open({ view: 'OnRampProviders' })
  }

  const handleOpenSwap = (): void => {
    open({ view: 'Swap' })
  }

  const handleCopyAddress = (e: React.MouseEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    if (address) void navigator.clipboard.writeText(address)
  }

  if (isConnected && address) {
    const formattedUsdc =
      usdcBalance?.value != null
        ? formatUnits(usdcBalance.value, USDC_DECIMALS)
        : null
    const displayUsdc =
      formattedUsdc != null
        ? Number(formattedUsdc).toLocaleString(undefined, {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          })
        : null

    return (
      <div className="flex items-center gap-2">
        {displayUsdc != null && (
          <span
            className="text-sm text-gray-300 px-2 py-1 rounded bg-gray-700 shrink-0"
            aria-label={`USDC balance: ${displayUsdc}`}
          >
            {displayUsdc} USDC
          </span>
        )}
        <DropdownMenu>
        <DropdownMenuTrigger
          type="button"
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition-colors outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 focus:ring-offset-gray-800"
          aria-label="Wallet menu"
          aria-haspopup="menu"
        >
          <span className="text-sm text-gray-200 font-mono" title={address}>
            {truncateAddress(address)}
          </span>
          <ChevronDown size={18} className="shrink-0" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="bg-gray-800 border-gray-700 text-white min-w-[14rem]"
        >
          <div
            className="flex items-center gap-2 px-2 py-1.5 text-sm"
            role="presentation"
          >
            <span className="font-mono text-gray-300 truncate flex-1 min-w-0">
              {truncateAddress(address)}
            </span>
            <button
              type="button"
              onClick={handleCopyAddress}
              className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-white transition-colors shrink-0"
              aria-label="Copy address"
              tabIndex={0}
            >
              <Copy size={16} aria-hidden />
            </button>
          </div>
          <DropdownMenuSeparator className="bg-gray-700" />
          <DropdownMenuItem
            onClick={handleOpenOnramp}
            className="focus:bg-gray-700 focus:text-white cursor-pointer"
          >
            <Banknote size={18} className="shrink-0" aria-hidden />
            Buy
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={handleOpenSwap}
            className="focus:bg-gray-700 focus:text-white cursor-pointer"
          >
            <ArrowLeftRight size={18} className="shrink-0" aria-hidden />
            Swap
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-gray-700" />
          <DropdownMenuItem
            onClick={handleDisconnect}
            variant="destructive"
            className="focus:bg-red-500/10 focus:text-red-400 cursor-pointer text-red-400"
          >
            <LogOut size={18} className="shrink-0" aria-hidden />
            Disconnect
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      </div>
    )
  }

  return <appkit-button />
}

export default function Header() {
  const [isOpen, setIsOpen] = useState(false)
  const [groupedExpanded, setGroupedExpanded] = useState<
    Record<string, boolean>
  >({})

  return (
    <>
      <header className="p-4 flex items-center justify-between bg-gray-800 text-white shadow-lg">
        <div className="flex items-center">
          <button
            onClick={() => setIsOpen(true)}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
            aria-label="Open menu"
          >
            <Menu size={24} />
          </button>
          <h1 className="ml-4 text-xl font-semibold">
            <Link to="/">
              <img
                src="/tanstack-word-logo-white.svg"
                alt="TanStack Logo"
                className="h-10"
              />
            </Link>
          </h1>
        </div>
        <div className="flex items-center gap-2 min-w-[120px] justify-end">
          {!hasReownProjectId ? (
            <span className="text-sm text-gray-400">
              Set VITE_REOWN_PROJECT_ID to connect
            </span>
          ) : !useContext(WagmiReadyContext) ? (
            <span className="text-sm text-gray-500">Loading…</span>
          ) : (
            <WalletSection />
          )}
        </div>
      </header>

      <aside
        className={`fixed top-0 left-0 h-full w-80 bg-gray-900 text-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <h2 className="text-xl font-bold">Navigation</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Close menu"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <Link
            to="/"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                'flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2',
            }}
          >
            <Home size={20} />
            <span className="font-medium">Home</span>
          </Link>

          {/* Demo Links Start */}

          <Link
            to="/demo/start/server-funcs"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                'flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2',
            }}
          >
            <SquareFunction size={20} />
            <span className="font-medium">Start - Server Functions</span>
          </Link>

          <Link
            to="/demo/start/api-request"
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
            activeProps={{
              className:
                'flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2',
            }}
          >
            <Network size={20} />
            <span className="font-medium">Start - API Request</span>
          </Link>

          <div className="flex flex-row justify-between">
            <Link
              to="/demo/start/ssr"
              onClick={() => setIsOpen(false)}
              className="flex-1 flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
              activeProps={{
                className:
                  'flex-1 flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2',
              }}
            >
              <StickyNote size={20} />
              <span className="font-medium">Start - SSR Demos</span>
            </Link>
            <button
              className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
              onClick={() =>
                setGroupedExpanded((prev) => ({
                  ...prev,
                  StartSSRDemo: !prev.StartSSRDemo,
                }))
              }
            >
              {groupedExpanded.StartSSRDemo ? (
                <ChevronDown size={20} />
              ) : (
                <ChevronRight size={20} />
              )}
            </button>
          </div>
          {groupedExpanded.StartSSRDemo && (
            <div className="flex flex-col ml-4">
              <Link
                to="/demo/start/ssr/spa-mode"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
                activeProps={{
                  className:
                    'flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2',
                }}
              >
                <StickyNote size={20} />
                <span className="font-medium">SPA Mode</span>
              </Link>

              <Link
                to="/demo/start/ssr/full-ssr"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
                activeProps={{
                  className:
                    'flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2',
                }}
              >
                <StickyNote size={20} />
                <span className="font-medium">Full SSR</span>
              </Link>

              <Link
                to="/demo/start/ssr/data-only"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-800 transition-colors mb-2"
                activeProps={{
                  className:
                    'flex items-center gap-3 p-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 transition-colors mb-2',
                }}
              >
                <StickyNote size={20} />
                <span className="font-medium">Data Only</span>
              </Link>
            </div>
          )}

          {/* Demo Links End */}
        </nav>
      </aside>
    </>
  )
}
