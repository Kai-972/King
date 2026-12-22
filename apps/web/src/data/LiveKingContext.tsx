import React, { createContext, useContext, useMemo } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { createKingClient, KEEPER_URL, type BrowserWallet, type KingClient } from "./king";

const LiveKingContext = createContext<KingClient | null>(null);

/** Builds the live devnet KingClient from useWallet() in a React context with useMemo keyed on publicKey. */
export function LiveKingProvider({ children }: { children: React.ReactNode }) {
  const { publicKey, signTransaction } = useWallet();
  const pubkeyStr = publicKey?.toBase58() ?? null;

  const liveClient = useMemo(() => {
    const wallet: BrowserWallet | null =
      publicKey && signTransaction
        ? { publicKey, signTransaction }
        : null;
    return createKingClient({
      wallet,
      keeperUrl: KEEPER_URL,
    });
    // Rebuild cleanly whenever the connected wallet publicKey changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pubkeyStr, signTransaction]);

  return (
    <LiveKingContext.Provider value={liveClient}>
      {children}
    </LiveKingContext.Provider>
  );
}

export function useLiveKing(): KingClient {
  const ctx = useContext(LiveKingContext);
  if (!ctx) {
    throw new Error("useLiveKing must be used inside LiveKingProvider");
  }
  return ctx;
}
