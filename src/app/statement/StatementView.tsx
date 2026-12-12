"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import QRCode from "qrcode";
import { House, Wallet } from "@phosphor-icons/react/dist/ssr";
import { StatementSheet, type AnchorInfo } from "@/components/StatementSheet";
import { NO_PROGRESS, ScanProgress, nextProgress, type ProgressState } from "@/components/ScanProgress";
import { readJob } from "@/lib/readJob";
import { Wordmark } from "@/components/Mark";
import { encodeMemo } from "@/lib/memo";
import { short } from "@/lib/format";
import type { Statement } from "@/lib/types";

const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

export function StatementView() {
  const q = useSearchParams();
  const router = useRouter();
  const { publicKey, signTransaction, sendTransaction } = useWallet();
  const { connection } = useConnection();

  const wallet = q.get("wallet") ?? "";
  const from = q.get("from") ?? "";
  const to = q.get("to") ?? "";
  const x = q.get("x") ?? "";
  const anchorSig = q.get("anchor");
  const anchorAt = q.get("at");

  // The latest answer from the server, tagged with the inputs it was built from.
  const [result, setResult] = useState<{ key: string; s?: Statement; error?: string } | null>(null);
  const [name, setName] = useState(q.get("name") ?? "");
  const [anchoring, setAnchoring] = useState(false);
  const [anchorError, setAnchorError] = useState<string | null>(null);
  const [qr, setQr] = useState<{ sig: string; dataUrl: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [prog, setProg] = useState<{ tag: string; s: ProgressState }>({ tag: "", s: NO_PROGRESS });

  const key = `${wallet}|${from}|${to}|${x}`;
  const tag = `${key}#${attempt}`;
  const progress = prog.tag === tag ? prog.s : NO_PROGRESS;
  // A statement still answers the current URL if only its pinned period was added to it.
  const fits = (r: typeof result) =>
    !!r &&
    (r.key === key ||
      (!!r.s &&
        r.s.params.wallet === wallet &&
        String(r.s.params.from) === from &&
        String(r.s.params.to) === to &&
        r.s.params.exclude.join(",") === x));
  const current = fits(result) ? result : null;
  const s = current?.s ?? null;
  const error = current?.error ?? null;
  const loading = !current;

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(q.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      router.replace(`/statement?${next.toString()}`, { scroll: false });
    },
    [q, router],
  );

  // Read the statement from the chain whenever its inputs change.
  const upToDate = fits(result);
  useEffect(() => {
    if (upToDate) return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({ wallet });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (x) params.set("x", x);
    params.set("stream", "1");
    readJob<Statement>(
      `/api/statement?${params}`,
      (p) => setProg((cur) => ({ tag, s: nextProgress(cur.tag === tag ? cur.s : NO_PROGRESS, p) })),
      ctrl.signal,
    )
      .then((body) => setResult({ key, s: body }))
      .catch((e) => {
        if (!ctrl.signal.aborted) setResult({ key, error: e.message || "Could not build the statement." });
      });
    // Leaving the page, or changing what's asked, stops the server reading.
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const retry = () => {
    setResult(null);
    setAttempt((a) => a + 1);
  };

  // Pin the exact period into the URL so the statement can be rebuilt identically later.
  useEffect(() => {
    if (s && (String(s.params.to) !== to || String(s.params.from) !== from))
      setParams({ from: String(s.params.from), to: String(s.params.to) });
  }, [s, from, to, setParams]);

  // Once anchored, draw the QR code that points at the public verify page.
  const verifyUrl =
    anchorSig && typeof window !== "undefined" ? `${window.location.origin}/verify?tx=${anchorSig}` : null;
  useEffect(() => {
    if (!anchorSig || !verifyUrl) return;
    let live = true;
    QRCode.toDataURL(verifyUrl, { margin: 0, width: 264, color: { dark: "#17261f", light: "#ffffff" } }).then(
      (dataUrl) => live && setQr({ sig: anchorSig, dataUrl }),
    );
    return () => {
      live = false;
    };
  }, [anchorSig, verifyUrl]);
  const anchor: AnchorInfo | null =
    anchorSig && verifyUrl
      ? {
          signature: anchorSig,
          at: anchorAt ? Number(anchorAt) : null,
          qr: qr?.sig === anchorSig ? qr.dataUrl : null,
          verifyUrl,
        }
      : null;

  const senders = useMemo(() => {
    if (!s) return [];
    const totals = new Map<string, number>();
    for (const i of s.items) if (i.from && i.valueNgn && !i.dust) totals.set(i.from, (totals.get(i.from) ?? 0) + i.valueNgn);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  }, [s]);
  const excluded = useMemo(() => new Set(x.split(",").filter(Boolean)), [x]);

  const toggleSender = (addr: string) => {
    const next = new Set(excluded);
    if (next.has(addr)) next.delete(addr);
    else next.add(addr);
    // A different set of payments is a different statement, so any old anchor no longer applies.
    setParams({ x: [...next].join(","), anchor: null, at: null });
  };

  const isOwner = !!publicKey && publicKey.toBase58() === wallet;

  async function anchorStatement() {
    if (!s || !publicKey) return;
    setAnchoring(true);
    setAnchorError(null);
    try {
      const memo = encodeMemo(s);
      const ix = new TransactionInstruction({
        programId: MEMO_PROGRAM,
        keys: [{ pubkey: publicKey, isSigner: true, isWritable: false }],
        data: new TextEncoder().encode(memo) as unknown as Buffer,
      });
      const bh = await fetch("/api/anchor").then((r) => r.json());
      const tx = new Transaction({ feePayer: publicKey, blockhash: bh.blockhash, lastValidBlockHeight: bh.lastValidBlockHeight }).add(ix);
      let signature: string;
      if (signTransaction) {
        const signed = await signTransaction(tx);
        const res = await fetch("/api/anchor", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            tx: btoa(String.fromCharCode(...signed.serialize())),
            blockhash: bh.blockhash,
            lastValidBlockHeight: bh.lastValidBlockHeight,
          }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        signature = body.signature;
      } else {
        signature = await sendTransaction(tx, connection);
      }
      setParams({ anchor: signature, at: String(Math.floor(Date.now() / 1000)) });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setAnchorError(/reject|declin|cancel/i.test(msg) ? "You cancelled the signature in your wallet." : msg);
    } finally {
      setAnchoring(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-6 sm:px-8">
      <header className="no-print mx-auto mb-6 flex max-w-[1180px] flex-wrap items-center justify-between gap-3">
        <Link href="/" aria-label="Eri home">
          <Wordmark className="text-naira" />
        </Link>
        <nav aria-label="Statement" className="flex flex-wrap items-center gap-2">
          <Link href="/" className="pill pill-line pill-sm pill-collapse">
            <House size={18} weight="bold" aria-hidden="true" />
            <span className="max-sm:sr-only">Home</span>
          </Link>
          <Link href="/#build" className="pill pill-ink pill-sm">
            <Wallet size={18} weight="bold" aria-hidden="true" />
            <span className="max-sm:hidden">Check another wallet</span>
            <span className="sm:hidden">Another wallet</span>
          </Link>
        </nav>
      </header>
      <div className="mx-auto grid max-w-[1180px] grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {loading && <Reading wallet={wallet} progress={progress} />}
          {error && !loading && (
            <div className="mx-auto max-w-[560px] rounded-[24px] border border-alarm/40 bg-sheet p-8">
              <p className="font-semibold text-alarm">We couldn&rsquo;t build this statement</p>
              <p className="mt-2 text-[15px]">{error}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" onClick={retry} className="pill pill-ink pill-sm">
                  Try again
                </button>
                <Link href="/#build" className="pill pill-line pill-sm">
                  Check another wallet
                </Link>
              </div>
            </div>
          )}
          {s && !loading && !error && <StatementSheet s={s} holderName={name} anchor={anchor} />}
        </div>

        {s && !loading && !error && (
          <aside className="no-print flex flex-col gap-7 rounded-[24px] border border-rule bg-sheet p-6 text-[14px] lg:sticky lg:top-6 lg:self-start">
            <section>
              <label htmlFor="holder" className="font-semibold">
                Your name on the statement
              </label>
              <input
                id="holder"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => setParams({ name })}
                placeholder="As on your ID"
                className="mt-2 h-11 w-full rounded-[12px] border border-rule bg-mist px-3"
              />
              <p className="mt-1 text-[12px] text-ink-soft">Printed on the page only. It never goes on the blockchain.</p>
            </section>

            {senders.length > 0 && (
              <section>
                <h2 className="font-semibold">Leave out your own wallets</h2>
                <p className="mt-1 text-[12px] text-ink-soft">
                  Moving your own money isn&rsquo;t income. Tick any sender that is you.
                </p>
                <ul className="mt-2 flex flex-col gap-1">
                  {senders.slice(0, 8).map((a) => (
                    <li key={a}>
                      <label className="figures flex items-center gap-2">
                        <input type="checkbox" checked={excluded.has(a)} onChange={() => toggleSender(a)} />
                        {short(a, 6)}
                      </label>
                    </li>
                  ))}
                  {[...excluded].filter((a) => !senders.includes(a)).map((a) => (
                    <li key={a}>
                      <label className="figures flex items-center gap-2">
                        <input type="checkbox" checked onChange={() => toggleSender(a)} />
                        {short(a, 6)}
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <h2 className="font-semibold">Make it verifiable</h2>
              {anchor ? (
                <p className="mt-1 text-[13px]">
                  Anchored. Anyone can scan the code on the statement to check it.{" "}
                  <a className="underline underline-offset-4" href={anchor.verifyUrl}>
                    Open the verify page
                  </a>
                </p>
              ) : (
                <>
                  <p className="mt-1 text-[12px] text-ink-soft">
                    Sign one small Solana transaction from this wallet. It records the statement&rsquo;s fingerprint, proving
                    you own the wallet. The network fee is under ₦1 in SOL.
                  </p>
                  <div className="mt-3">
                    {isOwner ? (
                      <button
                        onClick={anchorStatement}
                        disabled={anchoring}
                        className="pill w-full bg-stamp text-white disabled:opacity-60"
                      >
                        {anchoring ? "Waiting for your wallet…" : "Sign and anchor"}
                      </button>
                    ) : (
                      <>
                        <WalletMultiButton />
                        {publicKey && (
                          <p className="mt-2 text-[12px] text-alarm">
                            Connected wallet {short(publicKey.toBase58())} is not the wallet on this statement.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  {anchorError && <p className="mt-2 text-[12px] text-alarm">{anchorError}</p>}
                </>
              )}
            </section>

            <section>
              <button
                onClick={() => window.print()}
                className="pill pill-ink w-full"
              >
                Save as PDF
              </button>
              <p className="mt-1 text-[12px] text-ink-soft">Choose &ldquo;Save as PDF&rdquo; in the print window.</p>
            </section>
          </aside>
        )}
      </div>
    </main>
  );
}

function Reading({ wallet, progress }: { wallet: string; progress: ProgressState }) {
  return (
    <div className="field relative isolate mx-auto max-w-[860px] overflow-hidden rounded-[24px] px-8 py-16 text-white sm:px-12">
      <div className="ribs absolute inset-0 -z-10" />
      <p className="display text-[clamp(28px,4vw,44px)]">Reading payments to {wallet ? short(wallet, 6) : "your wallet"} from Solana</p>
      <p className="mt-4 max-w-[48ch] text-[15px] leading-6 text-on-dark-soft">
        Then pricing each one in naira at the hour it arrived. A busy wallet can take a few minutes.
      </p>
      <ScanProgress state={progress} />
    </div>
  );
}
