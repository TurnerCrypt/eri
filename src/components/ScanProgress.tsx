"use client";

import { useEffect, useState } from "react";
import type { Progress } from "@/lib/types";

/** What the page knows about a running build: the latest step, and any pause Solana asked for. */
export type ProgressState = {
  last: Progress | null;
  waitUntil: number | null;
  waitFor: "solana" | "coingecko" | null;
  readingSince: number | null;
};

export const NO_PROGRESS: ProgressState = { last: null, waitUntil: null, waitFor: null, readingSince: null };

export function nextProgress(prev: ProgressState, p: Progress): ProgressState {
  if (p.phase === "waiting") return { ...prev, waitUntil: Date.now() + p.seconds * 1000, waitFor: p.source };
  const readingSince = p.phase === "reading" && prev.readingSince == null ? Date.now() : prev.readingSince;
  return { ...prev, last: p, readingSince };
}

function fraction(p: Progress | null) {
  if (!p || p.phase === "waiting") return 0.02;
  if (p.phase === "accounts") return 0.04;
  if (p.phase === "history") return 0.06 + 0.14 * (p.total ? p.done / p.total : 1);
  if (p.phase === "reading") return 0.2 + 0.72 * (p.total ? p.done / p.total : 1);
  return 0.95;
}

function timeLeft(seconds: number) {
  if (seconds < 50) return "Less than a minute left";
  const m = Math.round(seconds / 60);
  return m <= 1 ? "About a minute left" : `About ${m} minutes left`;
}

/** A progress bar and two lines that say exactly what Eri is doing, on a dark panel. */
export function ScanProgress({ state }: { state: ProgressState }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const p = state.last;
  const f = fraction(p);
  const waiting = state.waitUntil != null && state.waitUntil > now ? Math.ceil((state.waitUntil - now) / 1000) : null;

  let step = "Finding the wallet's token accounts";
  let detail = "";
  if (p?.phase === "history") {
    step = "Collecting the wallet's history";
    detail = `${p.done} of ${p.total} accounts checked`;
  } else if (p?.phase === "reading") {
    step = p.total ? "Reading each transaction" : "No transactions in this period";
    detail = `${p.done.toLocaleString("en")} of ${p.total.toLocaleString("en")} read`;
    if (state.readingSince && p.done >= 8 && p.done < p.total) {
      const rate = p.done / ((now - state.readingSince) / 1000);
      detail += `. ${timeLeft((p.total - p.done) / rate)}`;
    }
  } else if (p?.phase === "pricing") {
    step = "Pricing each payment in naira with CoinGecko";
  }

  return (
    <div className="mt-10">
      <div
        className="h-1.5 overflow-hidden rounded-full bg-white/15"
        role="progressbar"
        aria-label="Statement progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(f * 100)}
      >
        <div
          className="h-full origin-left rounded-full bg-mint transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${f})` }}
        />
      </div>
      <p className="mt-4 text-[15px] font-medium" aria-live="polite">
        {step}
      </p>
      <p className="figures mt-1 min-h-6 text-[14px] text-on-dark-soft">
        {waiting != null
          ? `${state.waitFor === "coingecko" ? "CoinGecko's free API" : "Solana's free server"} asked Eri to pause. Carrying on in ${waiting}s.`
          : detail}
      </p>
    </div>
  );
}
