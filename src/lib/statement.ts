import "server-only";
import { createHash } from "node:crypto";
import { scanIncoming, type ScanOptions } from "./solana";
import { HAS_CG_KEY, ngnSeries, nearest, poolUsdPrice, resolveToken, type PriceSource } from "./coingecko";
import { onWait } from "./waits";
import { KNOWN_MINTS } from "./mints";
import type { Statement, StatementItem, StatementParams } from "./types";

export const MAX_EXCLUDED = 6;
export const MAX_RANGE_DAYS = 366;
/** Payments worth less than this are treated as spam. */
export const DUST_NGN = 500;

/**
 * Fingerprint of a statement. It covers what the chain can prove (wallet, period, excluded
 * senders, and every payment's signature, mint and exact amount), not the naira prices,
 * which a verifier re-derives from CoinGecko.
 */
export function digestOf(p: StatementParams, items: Pick<StatementItem, "signature" | "mint" | "rawAmount" | "blockTime">[]) {
  const lines = [
    "eri:v1",
    p.wallet,
    String(p.from),
    String(p.to),
    [...p.exclude].sort().join(","),
    ...[...items]
      .sort((a, b) => a.blockTime - b.blockTime || a.signature.localeCompare(b.signature) || a.mint.localeCompare(b.mint))
      .map((i) => `${i.signature}:${i.mint}:${i.rawAmount}`),
  ];
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}

export async function buildStatement(p: StatementParams, opts: ScanOptions = {}): Promise<Statement> {
  // Tell the page whenever Solana or CoinGecko asks Eri to pause, so it never looks frozen.
  const stop = onWait((source, seconds) => opts.onProgress?.({ phase: "waiting", source, seconds }));
  try {
    return await build(p, opts);
  } finally {
    stop();
  }
}

async function build(p: StatementParams, opts: ScanOptions): Promise<Statement> {
  const scan = await scanIncoming(p.wallet, p.from, p.to, p.mints, opts);
  opts.onProgress?.({ phase: "pricing" });
  const excluded = new Set(p.exclude);
  const transfers = scan.transfers.filter((t) => !(t.from && excluded.has(t.from)));

  // NGN price per coin across the whole period, fetched once per coin.
  const usdcNgn = await ngnSeries("usd-coin", p.from, p.to);
  const infos = new Map<string, Awaited<ReturnType<typeof resolveToken>>>();
  for (const mint of new Set(transfers.map((t) => t.mint))) infos.set(mint, await resolveToken(mint));

  const series = new Map<string, Awaited<ReturnType<typeof ngnSeries>>>();
  for (const info of infos.values()) {
    if (info.coinId && !series.has(info.coinId)) {
      series.set(info.coinId, info.coinId === "usd-coin" ? usdcNgn : await ngnSeries(info.coinId, p.from, p.to));
    }
  }

  const MAX_GAP_MS = 2 * 86400 * 1000;
  let poolLookups = 0;
  const items: StatementItem[] = [];
  for (const t of transfers) {
    const info = infos.get(t.mint)!;
    const ms = t.blockTime * 1000;
    let priceNgn: number | null = null;
    let source: PriceSource | null = null;
    if (info.coinId) {
      const pt = nearest(series.get(info.coinId) ?? [], ms);
      if (pt && Math.abs(pt[0] - ms) <= MAX_GAP_MS) {
        priceNgn = pt[1];
        source = { kind: "coin", coinId: info.coinId, at: pt[0] };
      }
    } else if (poolLookups < (HAS_CG_KEY ? 40 : 8)) {
      poolLookups++;
      const pool = await poolUsdPrice(t.mint, t.blockTime);
      const fx = nearest(usdcNgn, ms);
      if (pool && fx && Math.abs(pool.at - ms) <= MAX_GAP_MS) {
        priceNgn = pool.usd * fx[1];
        source = { kind: "pool", pool: pool.pool, at: pool.at, usd: pool.usd, ngnPerUsd: fx[1] };
      }
    }
    items.push({
      ...t,
      symbol: info.symbol,
      tokenName: info.name,
      priceNgn,
      valueNgn: priceNgn == null ? null : Number(t.amount) * priceNgn,
      source,
    });
  }
  items.sort((a, b) => a.blockTime - b.blockTime || a.signature.localeCompare(b.signature));

  // Tiny transfers are almost always address-poisoning spam, not income. They stay listed
  // (and in the fingerprint) but never count towards totals.
  for (const i of items) i.dust = i.valueNgn != null && i.valueNgn < DUST_NGN;
  const priced = items.filter((i) => i.valueNgn != null && !i.dust);
  const byMonth = new Map<string, { ngn: number; count: number }>();
  const byAsset = new Map<string, { symbol: string; amount: number; ngn: number; count: number }>();
  for (const i of priced) {
    const month = new Date(i.blockTime * 1000).toISOString().slice(0, 7);
    const m = byMonth.get(month) ?? { ngn: 0, count: 0 };
    m.ngn += i.valueNgn!;
    m.count++;
    byMonth.set(month, m);
    const a = byAsset.get(i.mint) ?? { symbol: i.symbol, amount: 0, ngn: 0, count: 0 };
    a.amount += Number(i.amount);
    a.ngn += i.valueNgn!;
    a.count++;
    byAsset.set(i.mint, a);
  }
  // Fill empty months so the chart and averages are honest.
  const months: { month: string; ngn: number; count: number }[] = [];
  const d = new Date(p.from * 1000);
  d.setUTCDate(1);
  while (d.getTime() <= p.to * 1000) {
    const key = d.toISOString().slice(0, 7);
    months.push({ month: key, ...(byMonth.get(key) ?? { ngn: 0, count: 0 }) });
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  const totalNgn = priced.reduce((s, i) => s + i.valueNgn!, 0);
  const latestRate = nearest(usdcNgn, p.to * 1000);

  return {
    version: 1,
    params: p,
    items,
    totals: {
      ngn: totalNgn,
      usdEquivalent: latestRate ? totalNgn / latestRate[1] : null,
      count: items.length,
      pricedCount: priced.length,
      months,
      assets: [...byAsset.values()].sort((a, b) => b.ngn - a.ngn),
      monthlyAverageNgn: months.length ? totalNgn / months.length : 0,
    },
    scan: {
      scannedTransactions: scan.scannedTransactions,
      skippedSwaps: scan.skippedSwaps,
      truncated: scan.truncated,
    },
    // Mints outside the built-in list must be named in the anchor so a verifier scans them too.
    extraMints: [...new Set(items.map((i) => i.mint))].filter((m) => !KNOWN_MINTS[m]),
    digest: digestOf(p, items),
    generatedAt: Math.floor(Date.now() / 1000),
  };
}

export { encodeMemo, decodeMemo } from "./memo";
