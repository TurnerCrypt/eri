import type { Statement } from "./types";

/** Memo written on Solana when a holder anchors a statement. No personal data goes on chain. */
export function encodeMemo(s: Pick<Statement, "params" | "digest" | "extraMints">) {
  const parts = ["eri:v1", String(s.params.from), String(s.params.to), s.digest];
  if (s.extraMints.length) parts.push("m=" + s.extraMints.join(","));
  if (s.params.exclude.length) parts.push("x=" + s.params.exclude.join(","));
  return parts.join("|");
}

export function decodeMemo(memo: string) {
  // The memo program's parsed form can arrive wrapped in quotes or brackets.
  const m = memo.match(/eri:v1\|[^"\]\s]+/);
  if (!m) return null;
  const [, from, to, digest, ...rest] = m[0].split("|");
  let mints: string[] = [];
  let exclude: string[] = [];
  for (const r of rest) {
    if (r.startsWith("m=")) mints = r.slice(2).split(",").filter(Boolean);
    if (r.startsWith("x=")) exclude = r.slice(2).split(",").filter(Boolean);
  }
  if (!/^[0-9a-f]{64}$/.test(digest ?? "")) return null;
  return { from: Number(from), to: Number(to), digest, mints, exclude };
}
