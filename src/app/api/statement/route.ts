import { PublicKey } from "@solana/web3.js";
import { buildStatement, MAX_EXCLUDED, MAX_RANGE_DAYS } from "@/lib/statement";
import { streamJob } from "@/lib/ndjson";
import type { StatementParams } from "@/lib/types";

export const maxDuration = 300;

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

function isKey(s: string) {
  try {
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
}

export function parseParams(q: URLSearchParams): StatementParams | string {
  const wallet = q.get("wallet")?.trim() ?? "";
  if (!isKey(wallet)) return "That doesn't look like a Solana wallet address.";
  const now = Math.floor(Date.now() / 1000);
  const to = Math.min(Number(q.get("to") || now), now);
  const from = Number(q.get("from") || to - 90 * 86400);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) return "The period is not valid.";
  if (to - from > MAX_RANGE_DAYS * 86400) return `A statement can cover at most ${MAX_RANGE_DAYS} days.`;
  const list = (k: string) =>
    (q.get(k) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const exclude = [...new Set(list("x"))];
  const mints = [...new Set(list("m"))];
  if (exclude.length > MAX_EXCLUDED) return `You can exclude at most ${MAX_EXCLUDED} senders.`;
  if (![...exclude, ...mints].every(isKey)) return "One of the excluded addresses is not valid.";
  return { wallet, from: Math.floor(from), to: Math.floor(to), exclude, mints };
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const p = parseParams(q);
  if (typeof p === "string") return bad(p);
  const opts = { signal: req.signal, deadline: Date.now() + 270_000 };
  // The page asks for a stream so it can show real progress; plain JSON stays for scripts.
  if (q.get("stream") === "1") {
    return streamJob(req.signal, (onProgress) => buildStatement(p, { ...opts, onProgress }));
  }
  try {
    return Response.json(await buildStatement(p, opts));
  } catch (e) {
    console.error(e);
    return bad(e instanceof Error ? e.message : "Something went wrong reading the chain.", 502);
  }
}
