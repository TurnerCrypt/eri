import "server-only";
import {
  Connection,
  PublicKey,
  type ConfirmedSignatureInfo,
  type ParsedTransactionWithMeta,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { KNOWN_MINTS, SOL_MINT } from "./mints";
import { DEDICATED_RPC, RPC_RPS, RPC_URL, RpcBusyError, pacedFetch } from "./rpc";
import type { Progress } from "./types";

export function connection() {
  // Our paced fetch handles refusals; web3.js's own retry would only add a second queue.
  return new Connection(RPC_URL, {
    commitment: "confirmed",
    disableRetryOnRateLimit: true,
    fetch: pacedFetch as unknown as typeof fetch,
  });
}

/** Mainnet now carries version 1 transactions; the RPC rejects them unless we opt in. */
const TX_OPTS = { maxSupportedTransactionVersion: 1 } as unknown as { maxSupportedTransactionVersion: 0 };

/** A single payment that landed in the wallet. Amounts are decimal strings to stay exact. */
export type IncomingTransfer = {
  signature: string;
  blockTime: number; // unix seconds
  mint: string; // SOL_MINT for native SOL
  amount: string; // decimal string, e.g. "250.5"
  rawAmount: string; // integer string in base units
  decimals: number;
  from: string | null; // counterparty wallet, when it can be told
};

/** SOL received below this is treated as rent refunds / dust, not income. */
const SOL_DUST_LAMPORTS = 5_000_000n; // 0.005 SOL

function toDecimal(raw: bigint, decimals: number): string {
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      // The RPC already waited out its refusals; asking again would only make it worse.
      if (e instanceof RpcBusyError) throw e;
      lastErr = e;
      await sleep(400 * 2 ** i);
    }
  }
  throw lastErr;
}

/** Run `fn` over `items`, at most `limit` at a time; the first failure stops the rest. */
async function eachLimited<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  let failed: { e: unknown } | null = null;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length && !failed) {
        const item = items[next++];
        try {
          await fn(item);
        } catch (e) {
          failed ??= { e };
        }
      }
    }),
  );
  if (failed) throw (failed as { e: unknown }).e;
}

export type ScanOptions = {
  onProgress?: (p: Progress) => void;
  /** Stop early when the person leaves the page. */
  signal?: AbortSignal;
  /** Give up (with a clear message) rather than be cut off by the server's time limit. */
  deadline?: number;
};

/** All signatures touching `address` inside [from, to], newest first. */
async function signaturesInRange(
  conn: Connection,
  address: PublicKey,
  from: number,
  to: number,
  check: () => void,
  cap = 2000,
): Promise<ConfirmedSignatureInfo[]> {
  const out: ConfirmedSignatureInfo[] = [];
  let before: string | undefined;
  while (out.length < cap) {
    check();
    const page = await withRetry(() =>
      conn.getSignaturesForAddress(address, { before, limit: 1000 }),
    );
    if (page.length === 0) break;
    for (const s of page) {
      if (s.blockTime == null) continue;
      if (s.blockTime > to) continue;
      if (s.blockTime < from) return out;
      if (s.err == null) out.push(s);
    }
    before = page[page.length - 1].signature;
    if (page.length < 1000) break;
  }
  return out;
}

/**
 * Accounts whose history we scan: the wallet itself, every token account it holds now,
 * and the associated token account of each mint named in `mints` (these addresses are
 * derived, so their history can be found even after the account is closed).
 */
async function addressesToScan(conn: Connection, wallet: PublicKey, mints: string[]) {
  const set = new Map<string, PublicKey>();
  set.set(wallet.toBase58(), wallet);
  for (const programId of [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
    const res = await withRetry(() =>
      conn.getParsedTokenAccountsByOwner(wallet, { programId }),
    );
    for (const acc of res.value) set.set(acc.pubkey.toBase58(), acc.pubkey);
  }
  for (const mint of mints) {
    if (mint === SOL_MINT) continue;
    const known = KNOWN_MINTS[mint];
    const program = known?.token2022 ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
    try {
      const ata = getAssociatedTokenAddressSync(new PublicKey(mint), wallet, true, program);
      set.set(ata.toBase58(), ata);
    } catch {
      /* not a valid mint key: skip */
    }
  }
  return [...set.values()];
}

/** Net balance change per mint for `owner` in one transaction. */
function balanceDeltas(tx: ParsedTransactionWithMeta, owner: string) {
  const meta = tx.meta!;
  const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey.toBase58());
  const deltas = new Map<string, { raw: bigint; decimals: number }>();

  // Native SOL. Add the fee back when the owner paid it, so fees never look like spending.
  const idx = keys.indexOf(owner);
  if (idx >= 0) {
    let d = BigInt(meta.postBalances[idx]) - BigInt(meta.preBalances[idx]);
    if (idx === 0) d += BigInt(meta.fee);
    if (d !== 0n) deltas.set(SOL_MINT, { raw: d, decimals: 9 });
  }

  // SPL tokens, keyed by mint, for token accounts owned by `owner`.
  const add = (mint: string, raw: bigint, decimals: number) => {
    const cur = deltas.get(mint);
    deltas.set(mint, { raw: (cur?.raw ?? 0n) + raw, decimals });
  };
  for (const b of meta.preTokenBalances ?? []) {
    if (b.owner === owner) add(b.mint, -BigInt(b.uiTokenAmount.amount), b.uiTokenAmount.decimals);
  }
  for (const b of meta.postTokenBalances ?? []) {
    if (b.owner === owner) add(b.mint, BigInt(b.uiTokenAmount.amount), b.uiTokenAmount.decimals);
  }
  for (const [k, v] of deltas) if (v.raw === 0n) deltas.delete(k);
  return deltas;
}

/** Who sent `mint` in this transaction: the owner whose balance of it fell the most. */
function counterparty(tx: ParsedTransactionWithMeta, mint: string, owner: string): string | null {
  const meta = tx.meta!;
  if (mint === SOL_MINT) {
    const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey.toBase58());
    let best: { key: string; d: bigint } | null = null;
    keys.forEach((key, i) => {
      if (key === owner) return;
      const d = BigInt(meta.postBalances[i]) - BigInt(meta.preBalances[i]);
      if (d < 0n && (!best || d < best.d)) best = { key, d };
    });
    return (best as { key: string } | null)?.key ?? null;
  }
  const change = new Map<string, bigint>();
  for (const b of meta.preTokenBalances ?? []) {
    if (b.mint === mint && b.owner && b.owner !== owner)
      change.set(b.owner, (change.get(b.owner) ?? 0n) - BigInt(b.uiTokenAmount.amount));
  }
  for (const b of meta.postTokenBalances ?? []) {
    if (b.mint === mint && b.owner && b.owner !== owner)
      change.set(b.owner, (change.get(b.owner) ?? 0n) + BigInt(b.uiTokenAmount.amount));
  }
  let best: { key: string; d: bigint } | null = null;
  for (const [key, d] of change) if (d < 0n && (!best || d < best.d)) best = { key, d };
  return best?.key ?? null;
}

export type ScanResult = {
  transfers: IncomingTransfer[];
  scannedTransactions: number;
  skippedSwaps: number;
  truncated: boolean;
};

// A scan covers a fixed past window, so its answer can't change: keep recent ones so
// excluding a sender, or opening the verify page, doesn't re-read the whole wallet.
const scanCache = new Map<string, { at: number; result: ScanResult }>();
const CACHE_MS = 20 * 60 * 1000;

/**
 * Every plain incoming payment to `wallet` between `from` and `to` (unix seconds).
 * A transaction counts as a payment only if the wallet gained something and lost nothing
 * (beyond fees and rent), so swaps, trades and LP moves are left out.
 */
export async function scanIncoming(
  walletStr: string,
  from: number,
  to: number,
  extraMints: string[] = [],
  opts: ScanOptions = {},
): Promise<ScanResult> {
  const mints = [...new Set([...Object.keys(KNOWN_MINTS), ...extraMints])];
  const cacheKey = [walletStr, from, to, [...new Set(extraMints)].sort().join(",")].join("|");
  const hit = scanCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.result;

  const report = opts.onProgress ?? (() => {});
  const deadline = opts.deadline ?? Date.now() + 270_000;
  const check = () => {
    if (opts.signal?.aborted) throw new Error("Cancelled.");
    if (Date.now() > deadline) {
      throw new RpcBusyError(
        "Solana answered too slowly to finish this statement in time. Try a shorter period, or try again in a few minutes.",
      );
    }
  };
  const conn = connection();
  const wallet = new PublicKey(walletStr);
  const owner = wallet.toBase58();
  report({ phase: "accounts" });
  const addresses = await addressesToScan(conn, wallet, mints);

  const sigs = new Map<string, number>();
  let truncated = false;
  let listed = 0;
  report({ phase: "history", done: 0, total: addresses.length });
  // Slow answers are covered by having more requests in flight; the pace still caps the rate.
  const inFlight = DEDICATED_RPC ? Math.ceil(RPC_RPS) * 2 : 2;
  await eachLimited(addresses, inFlight, async (a) => {
    const list = await signaturesInRange(conn, a, from, to, check);
    if (list.length >= 2000) truncated = true;
    for (const s of list) sigs.set(s.signature, s.blockTime!);
    report({ phase: "history", done: ++listed, total: addresses.length });
  });

  const ordered = [...sigs.entries()].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  const MAX_TX = Number(process.env.MAX_TRANSACTIONS || 600);
  if (ordered.length > MAX_TX) truncated = true;
  const toFetch = ordered.slice(-MAX_TX);

  // Say so now, rather than after minutes of waiting, when the period is too busy to read in time.
  // Solana's public server lets about 10 reads through, then pauses for 10 seconds.
  const readRate = DEDICATED_RPC ? RPC_RPS : Math.min(RPC_RPS, 0.6);
  const needSeconds = toFetch.length / readRate;
  if (needSeconds > (deadline - Date.now()) / 1000) {
    const days = Math.max(1, Math.floor(((to - from) / 86400) * (((deadline - Date.now()) / 1000) / needSeconds)));
    throw new RpcBusyError(
      `This wallet has ${toFetch.length.toLocaleString("en")} transactions in this period, more than Eri can read from ` +
        `${DEDICATED_RPC ? "its Solana connection" : "Solana's free public server"} in one go. ` +
        `Choose a shorter period (about ${days} days fits).`,
    );
  }

  const transfers: IncomingTransfer[] = [];
  let skippedSwaps = 0;
  let unreadable = 0;
  let read = 0;
  report({ phase: "reading", done: 0, total: toFetch.length });
  await eachLimited(toFetch, inFlight, async ([signature, blockTime]) => {
    check();
    const tx = await withRetry(() => conn.getParsedTransaction(signature, TX_OPTS)).catch((e) => {
      if (e instanceof RpcBusyError) throw e;
      unreadable++;
      return null;
    });
    report({ phase: "reading", done: ++read, total: toFetch.length });
    if (!tx?.meta || tx.meta.err) return;
    const deltas = balanceDeltas(tx, owner);
    const gains = [...deltas.entries()].filter(([mint, d]) =>
      mint === SOL_MINT ? d.raw >= SOL_DUST_LAMPORTS : d.raw > 0n,
    );
    // Small SOL losses (rent for a new token account) don't make it a swap.
    const losses = [...deltas.entries()].filter(([mint, d]) =>
      mint === SOL_MINT ? d.raw <= -SOL_DUST_LAMPORTS : d.raw < 0n,
    );
    if (gains.length === 0) return;
    if (losses.length > 0) {
      skippedSwaps++;
      return;
    }
    for (const [mint, d] of gains) {
      transfers.push({
        signature,
        blockTime,
        mint,
        rawAmount: d.raw.toString(),
        decimals: d.decimals,
        amount: toDecimal(d.raw, d.decimals),
        from: counterparty(tx, mint, owner),
      });
    }
  });

  // A transaction we could not read would silently change the statement: fail loudly instead.
  if (unreadable > 0) throw new Error(`Could not read ${unreadable} transaction(s) from Solana. Try again, or use a dedicated RPC (SOLANA_RPC_URL).`);
  const result = { transfers, scannedTransactions: toFetch.length, skippedSwaps, truncated };
  scanCache.set(cacheKey, { at: Date.now(), result });
  for (const [k, v] of scanCache) if (scanCache.size > 40 || Date.now() - v.at > CACHE_MS) scanCache.delete(k);
  return result;
}

/** Read an anchor transaction: who signed it and what its memo says. */
export async function readAnchor(signature: string) {
  const conn = connection();
  const tx = await withRetry(() =>
    conn.getParsedTransaction(signature, TX_OPTS),
  );
  if (!tx || tx.meta?.err) return null;
  const signer = tx.transaction.message.accountKeys.find((k) => k.signer)?.pubkey.toBase58();
  let memo: string | null = null;
  for (const ix of tx.transaction.message.instructions) {
    if ("parsed" in ix && (ix.program === "spl-memo" || ix.programId.toBase58().startsWith("Memo"))) {
      memo = typeof ix.parsed === "string" ? ix.parsed : JSON.stringify(ix.parsed);
    }
  }
  return { signer: signer ?? null, memo, blockTime: tx.blockTime ?? null, slot: tx.slot };
}
