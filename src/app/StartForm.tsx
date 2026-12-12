"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

const PERIODS = [
  { months: 3, label: "3 months" },
  { months: 6, label: "6 months" },
  { months: 12, label: "12 months" },
];

const field =
  "mt-2 h-12 w-full rounded-[14px] border border-white/20 bg-white/10 px-4 text-[15px] text-white placeholder:text-white/45 focus-visible:border-white/60";

export function StartForm() {
  const router = useRouter();
  const { publicKey } = useWallet();
  // What the person typed wins; until they type, use the connected wallet.
  const [typed, setTyped] = useState<string | null>(null);
  const wallet = typed ?? publicKey?.toBase58() ?? "";
  const [months, setMonths] = useState(6);
  const [error, setError] = useState<string | null>(null);
  const [going, setGoing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // "Check another wallet" lands here: put the cursor in the address field.
  useEffect(() => {
    if (window.location.hash !== "#build" || !input.current) return;
    input.current.focus({ preventScroll: true });
    input.current.select();
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const w = wallet.trim();
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w)) {
      setError("Paste a Solana wallet address, or connect your wallet.");
      return;
    }
    setGoing(true);
    const to = Math.floor(Date.now() / 1000);
    const from = to - Math.round(months * 30.44 * 86400);
    const q = new URLSearchParams({ wallet: w, from: String(from), to: String(to) });
    router.push(`/statement?${q}`);
  }

  return (
    <form onSubmit={submit} className="glass-deep on-glass rounded-[28px] p-6 text-white sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-[20px] font-medium tracking-tight">Make your statement</h2>
        <WalletMultiButton />
      </div>

      <label htmlFor="wallet" className="mt-6 block text-[14px] text-white/80">
        Solana wallet address
      </label>
      <input
        ref={input}
        id="wallet"
        value={wallet}
        onChange={(e) => {
          setTyped(e.target.value);
          setError(null);
        }}
        placeholder="Connect above, or paste it here"
        spellCheck={false}
        autoComplete="off"
        className={`${field} font-mono text-[13px]`}
        aria-invalid={!!error}
        aria-describedby={error ? "wallet-error" : undefined}
      />
      {error && (
        <p id="wallet-error" className="mt-2 text-[13px] text-alarm-soft">
          {error}
        </p>
      )}

      <fieldset className="mt-5">
        <legend className="text-[14px] text-white/80">Period</legend>
        <div className="mt-2 grid grid-cols-3 gap-2 rounded-[16px] bg-white/8 p-1">
          {PERIODS.map((p) => (
            <label
              key={p.months}
              className={`flex h-10 cursor-pointer items-center justify-center rounded-[12px] text-[14px] transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white ${
                months === p.months ? "bg-white font-medium text-ink" : "text-white/80 hover:bg-white/10"
              }`}
            >
              <input
                type="radio"
                name="period"
                className="sr-only"
                checked={months === p.months}
                onChange={() => setMonths(p.months)}
              />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>

      <button type="submit" disabled={going} className="pill pill-white mt-6 w-full disabled:opacity-70">
        {going ? "Opening your statement…" : "Build my statement"}
      </button>
    </form>
  );
}
