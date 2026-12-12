import { readAnchor } from "@/lib/solana";
import { buildStatement, decodeMemo } from "@/lib/statement";
import { streamJob } from "@/lib/ndjson";
import type { ScanOptions } from "@/lib/solana";
import type { Verification } from "@/lib/types";

export const maxDuration = 300;

/** Re-read the statement an anchor points to and compare fingerprints. */
async function verify(tx: string, opts: ScanOptions): Promise<Verification> {
  const fail = (reason: string, extra: Partial<Verification> = {}): Verification => ({
    anchor: tx,
    signer: null,
    anchoredAt: null,
    memoDigest: null,
    match: false,
    reason,
    statement: null,
    ...extra,
  });
  const anchor = await readAnchor(tx);
  if (!anchor) return fail("This transaction was not found on Solana mainnet.");
  const memo = anchor.memo ? decodeMemo(anchor.memo) : null;
  if (!memo || !anchor.signer) return fail("This transaction is not an Eri statement anchor.");

  // The wallet that signed the anchor is the wallet the statement is about:
  // only the holder of that wallet's key could have issued it.
  const statement = await buildStatement(
    { wallet: anchor.signer, from: memo.from, to: memo.to, exclude: memo.exclude, mints: memo.mints },
    opts,
  );
  const match = statement.digest === memo.digest;
  return {
    anchor: tx,
    signer: anchor.signer,
    anchoredAt: anchor.blockTime,
    memoDigest: memo.digest,
    match,
    reason: match ? undefined : "The payments on chain no longer match this statement's fingerprint. Treat it as altered.",
    statement,
  };
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const tx = q.get("tx")?.trim() ?? "";
  if (!/^[1-9A-HJ-NP-Za-km-z]{60,100}$/.test(tx)) {
    return Response.json({ error: "That is not a Solana transaction signature." }, { status: 400 });
  }
  const opts = { signal: req.signal, deadline: Date.now() + 270_000 };
  if (q.get("stream") === "1") {
    return streamJob(req.signal, (onProgress) => verify(tx, { ...opts, onProgress }));
  }
  try {
    return Response.json(await verify(tx, opts));
  } catch (e) {
    console.error(e);
    return Response.json(
      { error: e instanceof Error ? e.message : "Could not reach Solana or CoinGecko." },
      { status: 502 },
    );
  }
}
