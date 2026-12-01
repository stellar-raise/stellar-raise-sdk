export type NetworkName = "testnet" | "mainnet" | "futurenet" | "local";

export interface NetworkConfig {
  rpcUrl: string;
  networkPassphrase: string;
  horizonUrl: string;
}

export const NETWORK_PRESETS: Record<NetworkName, NetworkConfig> = {
  testnet: {
    rpcUrl: "https://soroban-testnet.stellar.org",
    networkPassphrase: "Test SDF Network ; September 2015",
    horizonUrl: "https://horizon-testnet.stellar.org",
  },
  mainnet: {
    rpcUrl: "https://soroban-rpc.mainnet.stellar.gateway.fm",
    networkPassphrase: "Public Global Stellar Network ; September 2015",
    horizonUrl: "https://horizon.stellar.org",
  },
  futurenet: {
    rpcUrl: "https://rpc-futurenet.stellar.org",
    networkPassphrase: "Test SDF Future Network ; October 2022",
    horizonUrl: "https://horizon-futurenet.stellar.org",
  },
  local: {
    rpcUrl: "http://localhost:8000/soroban/rpc",
    networkPassphrase: "Standalone Network ; February 2017",
    horizonUrl: "http://localhost:8000",
  },
};

export const DEFAULT_TX_FEE = "100000";
export const DEFAULT_TX_TIMEOUT_SECONDS = 30;
export const BPS_DENOMINATOR = 10_000;
export const STROOPS_PER_XLM = 10_000_000n;
