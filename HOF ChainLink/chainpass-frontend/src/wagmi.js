import { createConfig, http } from 'wagmi'
import { sepolia } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'

// Replace the RPC URL with your own (Alchemy / Infura / Ankr etc.)
const SEPOLIA_RPC_URL = 'https://eth-sepolia.g.alchemy.com/v2/pLBITLbdi15I58YDLiuvt'

export const wagmiConfig = createConfig({
  chains: [sepolia],
  connectors: [injected()],
  transports: {
    [sepolia.id]: http(SEPOLIA_RPC_URL),
  },
})
