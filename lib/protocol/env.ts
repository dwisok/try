/** Typed access to the LIVE-mode environment. All optional at build time. */
export interface LiveEnv {
  vaultAddress: string | null;
  usdgAddress: string | null;
  lzEndpoint: string | null;
  rpcUrl: string | null;
  chainId: number | null;
}

export function readLiveEnv(): LiveEnv {
  const chainIdRaw = process.env.NEXT_PUBLIC_RH_CHAIN_ID;
  return {
    vaultAddress: process.env.NEXT_PUBLIC_VAULT_ADDRESS ?? null,
    usdgAddress: process.env.NEXT_PUBLIC_USDG_ADDRESS ?? null,
    lzEndpoint: process.env.NEXT_PUBLIC_LZ_ENDPOINT ?? null,
    rpcUrl: process.env.NEXT_PUBLIC_RH_CHAIN_RPC ?? null,
    chainId: chainIdRaw ? Number(chainIdRaw) : null,
  };
}

/** LIVE mode can only be enabled when the contract addresses are set. */
export function liveEnvReady(env: LiveEnv = readLiveEnv()): boolean {
  return Boolean(env.vaultAddress && env.usdgAddress && env.rpcUrl && env.chainId);
}
