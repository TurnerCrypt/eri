import type { Statement, StatementItem } from "@/lib/types";
import {
  accountUrl,
  fmtAmount,
  fmtDate,
  fmtDateTime,
  fmtMonth,
  fmtNgn,
  fmtNgnWhole,
  fmtTime,
  fmtUsd,
  short,
  txUrl,
} from "@/lib/format";
import { Guilloche } from "./Guilloche";
import { Wordmark } from "./Mark";

export type AnchorInfo = { signature: string; at: number | null; qr: string | null; verifyUrl: string };

export function StatementSheet({
  s,
  holderName,
  anchor,
}: {
  s: Statement;
  holderName?: string;
  anchor?: AnchorInfo | null;
}) {
  const t = s.totals;
  const max = Math.max(1, ...t.months.map((m) => m.ngn));
  const counted = s.items.filter((i) => i.valueNgn != null && !i.dust);
  const notCounted = s.items.filter((i) => i.valueNgn == null || i.dust);

  return (
    <article className="sheet mx-auto w-full max-w-[860px] overflow-hidden rounded-[24px] bg-sheet shadow-[0_1px_0_var(--rule),0_40px_80px_-40px_rgba(15,42,31,0.35)]">
      {/* Masthead */}
      <header className="flex flex-col gap-4 px-5 pt-8 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:px-12 sm:pt-10">
        <div>
          <Wordmark className="text-naira" />
          <h1 className="mt-2 text-[15px] text-ink-soft">Statement of crypto income, in naira</h1>
        </div>
        <dl className="figures text-[13px] leading-6 sm:text-right">
          <div>
            <dt className="inline text-ink-soft">Period </dt>
            <dd className="inline">
              {fmtDate(s.params.from)} to {fmtDate(s.params.to)}
            </dd>
          </div>
          <div>
            <dt className="inline text-ink-soft">Issued </dt>
            <dd className="inline">{fmtDateTime(anchor?.at ?? s.generatedAt)} WAT</dd>
          </div>
        </dl>
      </header>

      {/* The denomination band */}
      <section className="relative mt-8 overflow-hidden border-y border-guilloche/60 bg-[#f1f7f3] px-5 py-8 sm:px-12">
        <Guilloche seed={s.digest} className="absolute inset-0 h-full w-full text-guilloche/70" />
        <div className="relative">
          <p className="text-[14px] text-ink-soft">Total received</p>
          <p className="wide figures mt-1 text-[clamp(36px,7vw,64px)] font-bold leading-none tracking-tight text-ink">
            {fmtNgn(t.ngn)}
          </p>
          <p className="figures mt-3 text-[14px] text-ink-soft">
            {t.pricedCount} payment{t.pricedCount === 1 ? "" : "s"}, averaging {fmtNgnWhole(t.monthlyAverageNgn)} a month
            {t.usdEquivalent != null && <> ({fmtUsd(t.usdEquivalent)} at today&rsquo;s rate)</>}
          </p>
        </div>
      </section>

      {/* Holder */}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-6 px-5 py-6 text-[14px] sm:grid-cols-[minmax(0,1fr)_auto] sm:px-12">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 sm:gap-x-6">
          <dt className="text-ink-soft">Account holder</dt>
          <dd>{holderName?.trim() || <span className="text-ink-soft">Not stated</span>}</dd>
          <dt className="text-ink-soft">Solana wallet</dt>
          <dd className="figures break-all">
            <a className="underline decoration-rule underline-offset-4 hover:decoration-ink" href={accountUrl(s.params.wallet)}>
              {s.params.wallet}
            </a>
          </dd>
          {s.params.exclude.length > 0 && (
            <>
              <dt className="text-ink-soft">Left out</dt>
              <dd className="figures">
                Payments from {s.params.exclude.map((a) => short(a)).join(", ")} (holder&rsquo;s own wallets)
              </dd>
            </>
          )}
        </dl>
        {t.assets.length > 0 && (
          <table className="figures text-[13px]">
            <caption className="pb-1 text-left text-ink-soft">Received by asset</caption>
            <tbody>
              {t.assets.map((a) => (
                <tr key={a.symbol}>
                  <td className="pr-4">{a.symbol}</td>
                  <td className="pr-4 text-right">{fmtAmount(a.amount)}</td>
                  <td className="text-right">{fmtNgnWhole(a.ngn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Monthly bars */}
      <section className="px-5 sm:px-12" aria-label="Income by month">
        <div className="flex h-28 items-end gap-1 border-b border-rule sm:gap-2">
          {t.months.map((m) => (
            <div key={m.month} className="flex h-full max-w-[72px] min-w-0 flex-1 flex-col justify-end" title={`${fmtMonth(m.month)}: ${fmtNgn(m.ngn)}`}>
              <div
                className="w-full rounded-t-[3px] bg-naira"
                style={{ height: `${Math.max(m.ngn > 0 ? 3 : 0, (m.ngn / max) * 100)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="figures mt-1 flex gap-1 text-[10px] text-ink-soft sm:gap-2 sm:text-[11px]">
          {t.months.map((m, i) => (
            // On a phone a long period labels every other month, so the labels fit.
            <span
              key={m.month}
              className={`min-w-0 max-w-[72px] flex-1 text-center ${t.months.length > 7 && i % 2 ? "max-sm:invisible" : ""}`}
            >
              {fmtMonth(m.month)}
            </span>
          ))}
        </div>
      </section>

      {/* Payments */}
      <section className="px-5 pt-8 sm:px-12">
        <h2 className="text-[15px] font-semibold">Payments received</h2>
        <PaymentTable items={counted} />
        {counted.length === 0 && (
          <p className="py-6 text-[14px] text-ink-soft">No incoming payments were found in this period.</p>
        )}
        {notCounted.length > 0 && (
          <details className="mt-4 text-[13px] text-ink-soft">
            <summary className="cursor-pointer">
              {notCounted.length} transfer{notCounted.length === 1 ? "" : "s"} not counted (spam-sized or unpriced)
            </summary>
            <PaymentTable items={notCounted} muted />
          </details>
        )}
      </section>

      {/* Verification */}
      <footer className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 border-t border-rule px-5 py-8 text-[13px] leading-6 text-ink-soft sm:grid-cols-[minmax(0,1fr)_auto] sm:px-12">
        <div className="max-w-[62ch]">
          <p>
            Each payment is read from the Solana blockchain and links to its transaction. Naira values use the{" "}
            <a className="underline underline-offset-4" href="https://www.coingecko.com/">
              CoinGecko
            </a>{" "}
            rate for that asset at the hour it arrived. Swaps and transfers out are not income and are left out.
          </p>
          {anchor ? (
            <p className="mt-3 text-ink">
              Scan the code or open{" "}
              <a className="break-all underline underline-offset-4" href={anchor.verifyUrl}>
                {anchor.verifyUrl.replace(/^https?:\/\//, "")}
              </a>{" "}
              to check this statement against the blockchain. Only the owner of this wallet could have issued it.
            </p>
          ) : (
            <p className="mt-3">This statement has not been anchored yet, so it cannot be verified.</p>
          )}
          <p className="figures mt-3 break-all text-[11px]">Fingerprint {s.digest}</p>
          <p className="mt-1 text-[11px]">Price data by CoinGecko.</p>
        </div>
        {anchor && (
          <div className="relative flex flex-col items-center gap-3">
            {anchor.qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={anchor.qr} alt="QR code to verify this statement" width={132} height={132} />
            )}
            <div className="stamp stamp-land wide px-3 py-1 text-center text-[13px] font-bold leading-5">
              Anchored on Solana
              <br />
              <span className="figures text-[11px] font-medium">{anchor.at ? fmtDate(anchor.at) : "just now"}</span>
            </div>
          </div>
        )}
      </footer>
    </article>
  );
}

function PaymentTable({ items, muted }: { items: StatementItem[]; muted?: boolean }) {
  if (items.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <table className={`figures narrow mt-3 w-full text-[13.5px] ${muted ? "opacity-70" : ""}`}>
        <thead>
          <tr className="border-b border-ink text-left text-ink-soft">
            <th className="py-2 pr-3 font-medium">Date (WAT)</th>
            <th className="py-2 pr-3 font-medium">From</th>
            <th className="py-2 pr-3 text-right font-medium">Received</th>
            <th className="py-2 pr-3 text-right font-medium max-sm:hidden">Rate</th>
            <th className="py-2 text-right font-medium">Naira value</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.signature + i.mint} className="border-b border-rule align-top">
              <td className="py-2 pr-3 whitespace-nowrap">
                <a className="hover:underline" href={txUrl(i.signature)} title="Open transaction">
                  {fmtDate(i.blockTime)}
                </a>
                <span className="block text-ink-soft sm:ml-2 sm:inline">{fmtTime(i.blockTime)}</span>
              </td>
              <td className="py-2 pr-3">{i.from ? short(i.from) : "Unknown"}</td>
              <td className="py-2 pr-3 text-right whitespace-nowrap">
                {fmtAmount(i.amount)} {i.symbol}
              </td>
              <td className="py-2 pr-3 text-right whitespace-nowrap text-ink-soft max-sm:hidden">
                {i.priceNgn != null ? fmtNgn(i.priceNgn) : "No price"}
              </td>
              <td className="py-2 text-right whitespace-nowrap">{i.valueNgn != null ? fmtNgn(i.valueNgn) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
