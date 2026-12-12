import "server-only";
import { announceWait } from "./waits";

/**
 * Every Solana RPC request goes through here, so Eri asks at a steady pace instead of
 * bursting and being refused. Solana's free public server allows very few transaction
 * reads per IP; a dedicated RPC (SOLANA_RPC_URL) allows far more.
 */
const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";
export const RPC_URL = process.env.SOLANA_RPC_URL?.trim() || PUBLIC_RPC;
export const DEDICATED_RPC = RPC_URL.replace(/\/+$/, "") !== PUBLIC_RPC;
/** Requests per second, shared by every scan running in this server instance. */
export const RPC_RPS = Math.max(0.2, Number(process.env.RPC_RPS) || (DEDICATED_RPC ? 8 : 2));

/** Thrown when the RPC keeps refusing requests: the caller should stop, not retry. */
export class RpcBusyError extends Error {}

const MAX_WAITS = 6;
let nextSlot = 0;
let pausedUntil = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function takeSlot() {
  for (;;) {
    const now = Date.now();
    const at = Math.max(now, nextSlot, pausedUntil);
    nextSlot = at + 1000 / RPC_RPS;
    if (at > now) await sleep(at - now);
    // A pause that began while we waited sends us back to the queue.
    if (Date.now() >= pausedUntil) return;
  }
}

/** A JSON-RPC answer that is a rate-limit refusal, even when the HTTP status is 200. */
function isRefusal(body: string) {
  if (body.length > 600 || !body.includes('"error"')) return false;
  try {
    const j = JSON.parse(body);
    const errs = (Array.isArray(j) ? j : [j]).map((x) => x?.error).filter(Boolean);
    return errs.some((e) => e.code === 429 || /too many requests/i.test(String(e.message)));
  } catch {
    return false;
  }
}

/** A fetch for web3.js's Connection: paced, and it waits out refusals as the server asks. */
export async function pacedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    await takeSlot();
    let res: Response;
    try {
      res = await fetch(input, init);
    } catch (e) {
      if (attempt >= 3) throw e;
      await sleep(500 * 2 ** attempt);
      continue;
    }
    let refused = res.status === 429;
    let body: string | null = null;
    if (!refused && res.ok) {
      body = await res.text();
      refused = isRefusal(body);
    }
    if (!refused) {
      return body == null ? res : new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
    }
    if (attempt >= MAX_WAITS) {
      throw new RpcBusyError(
        "Solana's free public server is refusing requests right now. Try again in a few minutes, or set SOLANA_RPC_URL to a dedicated RPC.",
      );
    }
    const seconds = Math.min(15, Math.max(2, Number(res.headers.get("retry-after")) || 10));
    pausedUntil = Math.max(pausedUntil, Date.now() + seconds * 1000);
    announceWait("solana", seconds);
  }
}
