import type { PriceSource } from "./coingecko";

export type StatementParams = {
  wallet: string;
  from: number; // unix seconds
  to: number; // unix seconds
  exclude: string[]; // sender wallets left out (e.g. the holder's own other wallets)
  mints: string[]; // extra mints to scan beyond the built-in list
};

export type StatementItem = {
  signature: string;
  blockTime: number;
  mint: string;
  symbol: string;
  tokenName: string;
  amount: string;
  rawAmount: string;
  decimals: number;
  from: string | null;
  priceNgn: number | null;
  valueNgn: number | null;
  source: PriceSource | null;
  dust?: boolean; // likely spam: listed, but not counted
};

export type Statement = {
  version: 1;
  params: StatementParams;
  items: StatementItem[];
  totals: {
    ngn: number;
    usdEquivalent: number | null;
    count: number;
    pricedCount: number;
    months: { month: string; ngn: number; count: number }[];
    assets: { symbol: string; amount: number; ngn: number; count: number }[];
    monthlyAverageNgn: number;
  };
  scan: { scannedTransactions: number; skippedSwaps: number; truncated: boolean };
  extraMints: string[];
  digest: string;
  generatedAt: number;
};

export type Verification = {
  anchor: string;
  signer: string | null;
  anchoredAt: number | null;
  memoDigest: string | null;
  match: boolean;
  reason?: string;
  statement: Statement | null;
};

/** Where a statement build has got to, streamed to the page while it works. */
export type Progress =
  | { phase: "accounts" }
  | { phase: "history"; done: number; total: number }
  | { phase: "reading"; done: number; total: number }
  | { phase: "waiting"; seconds: number; source: "solana" | "coingecko" }
  | { phase: "pricing" };
