import { useAccount, useConnect, useDisconnect } from 'wagmi'

const shorten = (addr) => `${addr.slice(0, 6)}…${addr.slice(-4)}`

export default function Wallet() {
  const { address, isConnected } = useAccount()
  const { connect, connectors, isPending } = useConnect()
  const { disconnect } = useDisconnect()

  if (isConnected) {
    return (
      <div className="wallet-bar">
        <span className="wallet-badge">
          <span className="wallet-dot" aria-hidden="true" />
          {shorten(address)}
        </span>
        <button
          id="btn-disconnect"
          className="btn btn-outline-sm"
          onClick={() => disconnect()}
        >
          Disconnect
        </button>
      </div>
    )
  }

  return (
    <button
      id="btn-connect"
      className="btn btn-primary"
      onClick={() => connect({ connector: connectors[0] })}
      disabled={isPending}
    >
      {isPending ? 'Connecting…' : 'Connect Wallet'}
    </button>
  )
}
