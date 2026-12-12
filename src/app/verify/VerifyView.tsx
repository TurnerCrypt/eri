"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { House } from "@phosphor-icons/react/dist/ssr";
import { StatementSheet } from "@/components/StatementSheet";
import { NO_PROGRESS, ScanProgress, nextProgress, type ProgressState } from "@/components/ScanProgress";
import { readJob } from "@/lib/readJob";
import { Wordmark } from "@/components/Mark";
import { fmtDateTime, fmtNgn, short, txUrl } from "@/lib/format";
import type { Verification } from "@/lib/types";

export function VerifyView() {
  const tx = useSearchParams().get("tx") ?? "";
  const [v, setV] = useState<Verification | null>(null);
  const [fetchError, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ProgressState>(NO_PROGRESS);
  const error = tx ? fetchError : "This link has no statement to check. Scan the code on the statement again.";

  useEffect(() => {
    if (!tx) return;
    const ctrl = new AbortController();
    readJob<Verification>(
      `/api/verify?tx=${encodeURIComponent(tx)}&stream=1`,
      (p) => setProgress((cur) => nextProgress(cur, p)),
      ctrl.signal,
    )
      .then(setV)
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e.message || "Could not check this statement right now. Try again in a minute.");
      });
    return () => ctrl.abort();
  }, [tx]);

  return (
    <main className="min-h-screen px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-[860px]">
        <header className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="Eri home">
            <Wordmark className="text-naira" />
          </Link>
          <Link href="/" className="pill pill-line pill-sm">
            <House size={18} weight="bold" aria-hidden="true" />
            Home
          </Link>
        </header>

        {!v && !error && (
          <div className="beam relative isolate mt-8 overflow-hidden rounded-[24px] p-10 text-on-dark">
            <p className="text-[18px]">Checking this statement against the Solana blockchain</p>
            <p className="mt-2 text-[14px] text-on-dark-soft">
              Re-reading every payment and re-pricing it with CoinGecko. A busy wallet can take a few minutes.
            </p>
            <ScanProgress state={progress} />
          </div>
        )}

        {error && (
          <div className="mt-8 rounded-[24px] border border-alarm/40 bg-sheet p-8">
            <p className="text-[20px] font-semibold text-alarm">Could not verify</p>
            <p className="mt-2">{error}</p>
            {tx && (
              <button type="button" onClick={() => window.location.reload()} className="pill pill-ink pill-sm mt-5">
                Try again
              </button>
            )}
          </div>
        )}

        {v && (
          <>
            <section
              className={`mt-8 grid gap-6 rounded-[24px] p-8 sm:grid-cols-[1fr_auto] ${v.match ? "beam text-on-dark" : "border border-alarm/40 bg-sheet"}`}
              aria-live="polite"
            >
              <div>
                <h1 className={`display text-[clamp(30px,4vw,44px)] ${v.match ? "" : "text-alarm"}`}>
                  {v.match ? "This statement is genuine." : "This statement does not match the blockchain."}
                </h1>
                {v.match && v.statement ? (
                  <p className="figures mt-4 max-w-[60ch] text-[15px] leading-6 text-on-dark-soft">
                    It was issued by the owner of wallet {short(v.signer!, 6)}
                    {v.anchoredAt && <> on {fmtDateTime(v.anchoredAt)} WAT</>}. Every payment below was re-read from
                    Solana just now, totalling {fmtNgn(v.statement.totals.ngn)}.
                  </p>
                ) : (
                  <p className="mt-3 max-w-[60ch] text-[15px] leading-6">{v.reason}</p>
                )}
                <p className="mt-3 text-[13px] opacity-80">
                  <a className="underline underline-offset-4" href={txUrl(v.anchor)}>
                    See the anchor transaction on Solscan
                  </a>
                </p>
              </div>
              {v.match && (
                <div className="stamp stamp-land self-center bg-sheet px-4 py-2 text-center text-[16px] font-semibold leading-6">
                  Verified
                  <br />
                  <span className="text-[12px] font-medium">on Solana</span>
                </div>
              )}
            </section>
            {v.statement && (
              <div className="mt-8">
                <StatementSheet
                  s={v.statement}
                  anchor={{ signature: v.anchor, at: v.anchoredAt, qr: null, verifyUrl: window.location.href }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
