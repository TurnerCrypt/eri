"use client";

import { useMemo, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import "@solana/wallet-adapter-react-ui/styles.css";

// The browser never talks to an RPC directly: blockhashes and sending go through our
// server (/api/anchor), so a private RPC key never reaches the client.
const BROWSER_RPC = "https://api.mainnet-beta.solana.com";

export function Providers({ children }: { children: ReactNode }) {
  // Wallets that follow the Wallet Standard (Phantom, Solflare, Backpack…) are found automatically.
  const wallets = useMemo(() => [], []);
  return (
    <ConnectionProvider endpoint={BROWSER_RPC}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
