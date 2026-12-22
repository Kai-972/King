import React, { useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import "@solana/wallet-adapter-react-ui/styles.css";

/** Devnet Wallet Standard provider (Phantom, Solflare, Backpack auto-discovered).
 *  NOTE: Never used to build game instructions — all game actions go through src/data/king.ts. */
const DEVNET_RPC_ENDPOINT = "https://rpc.magicblock.app/devnet";

export function WalletProviders({ children }: { children: React.ReactNode }) {
  // Empty array relies on Wallet Standard auto-detection for Phantom / Solflare / Backpack.
  const wallets = useMemo(() => [], []);

  return (
    <ConnectionProvider endpoint={DEVNET_RPC_ENDPOINT}>
      <WalletProvider wallets={wallets} autoConnect={false}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
