import "server-only";
import { KNOWN_MINTS } from "./mints";
import { announceWait } from "./waits";

/**
 * CoinGecko API client. The key stays on the server.
 *  COINGECKO_API_KEY + COINGECKO_PLAN=pro  -> pro-api.coingecko.com (Analyst plan from the hackathon)
 *  COINGECKO_API_KEY + COINGECKO_PLAN=demo -> api.coingecko.com with a Demo key
 *  no key                                  -> public endpoints (low rate limits, fine for trying it out)
 */
const KEY = process.env.COINGECKO_API_KEY;
const PLAN = (process.env.COINGECKO_PLAN || "pro").toLowerCase();
const IS_PRO = !!KEY && PLAN === "pro";
export const HAS_CG_KEY = !!KEY;

const BASE = IS_PRO ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const ONCHAIN_BASE = IS_PRO
  ? "https://pro-api.coingecko.com/api/v3/onchain"
  : "https://api.geckoterminal.com/api/v2";

function headers(): HeadersInit {
  const h: Record<string, string> = { accept: "application/json" };
  if (KEY) h[IS_PRO ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = KEY;
  return h;
}

async function cg<T>(url: string, tries = 5): Promise<T | null> {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { headers: headers(), cache: "no-store" });
    if (res.ok) return (await res.json()) as T;
    if (res.status === 404) return null;
    if (res.status === 429 || res.status >= 500) {
      const seconds = Math.min(30, Number(res.headers.get("retry-after")) || 2 * 2 ** i);
      if (res.status === 429) announceWait("coingecko", seconds);
      await new Promise((r) => setTimeout(r, seconds * 1000));
      continue;
    }
    throw new Error(`CoinGecko ${res.status} for ${url.replace(BASE, "").split("?")[0]}`);
  }
  throw new Error("CoinGecko rate limit: try again in a minute, or set COINGECKO_API_KEY");
}

export const VS = "ngn";

/** Where a price came from, so every naira figure on a statement can be traced. */
export type PriceSource =
  | { kind: "coin"; coinId: string; at: number } // CoinGecko coin price in NGN at `at` (ms)
  | { kind: "pool"; pool: string; at: number; usd: number; ngnPerUsd: number }; // onchain DEX pool

export type TokenInfo = { symbol: string; name: string; coinId: string | null };

const tokenCache = new Map<string, TokenInfo>();

/** Map a Solana mint to a CoinGecko coin, if CoinGecko lists one. */
export async function resolveToken(mint: string): Promise<TokenInfo> {
  const known = KNOWN_MINTS[mint];
  if (known) return { symbol: known.symbol, name: known.name, coinId: known.coingeckoId };
  const hit = tokenCache.get(mint);
  if (hit) return hit;
  const coin = await cg<{ id: string; symbol: string; name: string }>(
    `${BASE}/coins/solana/contract/${mint}`,
  );
  let info: TokenInfo;
  if (coin) {
    info = { symbol: coin.symbol.toUpperCase(), name: coin.name, coinId: coin.id };
  } else {
    // Long-tail token with no coin page: fall back to CoinGecko's onchain token data.
    const t = await cg<{ data?: { attributes?: { symbol?: string; name?: string } } }>(
      `${ONCHAIN_BASE}/networks/solana/tokens/${mint}`,
    );
    info = {
      symbol: t?.data?.attributes?.symbol?.toUpperCase() || mint.slice(0, 4) + "…",
      name: t?.data?.attributes?.name || "Unknown token",
      coinId: null,
    };
  }
  tokenCache.set(mint, info);
  return info;
}

type Series = [number, number][]; // [ms, price]
const seriesCache = new Map<string, Series>();

/**
 * Price history of a coin in NGN across [from, to] (unix seconds).
 * With a key, fetched in 89-day windows so CoinGecko returns hourly points for the whole
 * range. Without one, a single call (daily points past 90 days) to stay inside the free limit.
 */
export async function ngnSeries(coinId: string, from: number, to: number): Promise<Series> {
  const key = `${coinId}:${from}:${to}`;
  const hit = seriesCache.get(key);
  if (hit) return hit;
  const WINDOW = KEY ? 89 * 86400 : Infinity;
  const out: Series = [];
  for (let start = from - 3600; start < to; start += WINDOW) {
    const end = Math.min(start + WINDOW, to + 3600);
    const data = await cg<{ prices: Series }>(
      `${BASE}/coins/${coinId}/market_chart/range?vs_currency=${VS}&from=${start}&to=${end}`,
    );
    if (data?.prices) out.push(...data.prices);
  }
  out.sort((a, b) => a[0] - b[0]);
  seriesCache.set(key, out);
  return out;
}

/** The point in a series closest to `ms`. */
export function nearest(series: Series, ms: number): [number, number] | null {
  if (series.length === 0) return null;
  let lo = 0;
  let hi = series.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid][0] < ms) lo = mid + 1;
    else hi = mid;
  }
  const a = series[lo];
  const b = series[Math.max(0, lo - 1)];
  return Math.abs(a[0] - ms) <= Math.abs(b[0] - ms) ? a : b;
}

/** USD price of a long-tail token at a moment, from the hourly candle of its top Solana pool. */
const poolCache = new Map<string, string | null>();

export async function poolUsdPrice(mint: string, at: number) {
  let pool = poolCache.get(mint);
  if (pool === undefined) {
    const pools = await cg<{ data?: { attributes?: { address?: string } }[] }>(
      `${ONCHAIN_BASE}/networks/solana/tokens/${mint}/pools?page=1`,
    );
    pool = pools?.data?.[0]?.attributes?.address ?? null;
    poolCache.set(mint, pool);
  }
  if (!pool) return null;
  const ohlcv = await cg<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
    `${ONCHAIN_BASE}/networks/solana/pools/${pool}/ohlcv/hour?aggregate=1&limit=1&currency=usd&token=${mint}&before_timestamp=${at + 3600}`,
  );
  const candle = ohlcv?.data?.attributes?.ohlcv_list?.[0];
  if (!candle) return null;
  return { pool, at: candle[0] * 1000, usd: candle[4] };
}
