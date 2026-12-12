import { ArrowUpRight, QrCode, SealCheck, Wallet } from "@phosphor-icons/react/dist/ssr";
import { Wordmark } from "@/components/Mark";
import { Slot, hasAsset } from "@/components/Slot";
import { StartForm } from "./StartForm";

export default function Home() {
  const loop = hasAsset("hero-loop.mp4");
  return (
    <main className="page-grid min-h-screen">
      {/* ---------- Hero, framed ---------- */}
      <div className="mx-auto max-w-[1320px] px-4 pt-4 sm:px-5 sm:pt-5">
        <section
          id="start"
          className="field relative isolate overflow-hidden rounded-[24px] text-white [clip-path:inset(0_round_24px)] sm:rounded-[32px] sm:[clip-path:inset(0_round_32px)]"
          aria-labelledby="hero-title"
        >
          {loop && (
            <video
              className="absolute inset-0 -z-10 h-full w-full object-cover opacity-55"
              src="/images/hero-loop.mp4"
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
            />
          )}
          <div className="ribs absolute inset-0 -z-10" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-naira-deep/75 via-naira-deep/25 to-transparent" />
          <div className="grain absolute inset-0 -z-10" />

          {/* Nav */}
          <nav className="flex items-center justify-between px-6 pt-6 sm:px-8" aria-label="Main">
            <Wordmark />
            <div className="hidden items-center gap-7 text-[15px] text-white/80 md:flex">
              <a href="#how" className="hover:text-white">
                How it works
              </a>
              <a href="#verify" className="hover:text-white">
                How it&rsquo;s verified
              </a>
              <a href="#who" className="hover:text-white">
                Who it&rsquo;s for
              </a>
            </div>
            <a href="#build" className="pill pill-glass h-10 px-4 text-[14px]">
              Build a statement
            </a>
          </nav>

          <div className="grid min-h-[min(760px,calc(100svh-110px))] gap-10 px-6 pb-8 pt-10 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-6 lg:px-12 lg:pb-12">
            {/* Words */}
            <div className="flex flex-col justify-end">
              <p className="rise glass inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-[13px] text-white/90">
                <SealCheck size={16} weight="light" aria-hidden="true" />
                For Nigerians paid in crypto
              </p>
              <h1 id="hero-title" className="display rise rise-2 mt-6 max-w-[11ch] text-[clamp(48px,6.6vw,96px)]">
                Proof of income, in naira.
              </h1>
              <p className="rise rise-3 mt-6 max-w-[36ch] text-[18px] leading-7 text-on-dark-soft">
                Your Solana income as a naira statement anyone can verify.
              </p>
              <div className="rise rise-3 mt-8 flex flex-wrap gap-3">
                <a href="#build" className="pill pill-white">
                  Build my statement
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-white">
                    <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                  </span>
                </a>
                <a href="#verify" className="pill pill-glass">
                  See how it&rsquo;s checked
                </a>
              </div>
            </div>

            {/* The product, on glass */}
            <div className="relative flex items-center justify-center lg:justify-end">
              <div className="pointer-events-none absolute -top-4 right-0 h-[210px] w-[210px] sm:-right-6 sm:-top-2 sm:h-[260px] sm:w-[260px] lg:-top-8 lg:right-4 lg:h-[380px] lg:w-[380px]" aria-hidden="true">
                <Slot
                  file="hero-coin.png"
                  alt=""
                  className="float h-full w-full object-contain drop-shadow-[0_40px_60px_rgba(0,0,0,0.35)]"
                  fallback={<div className="rings float h-full w-full rounded-full" />}
                />
              </div>
              <div id="build" className="rise rise-3 relative z-20 mt-[196px] w-full max-w-[420px] sm:mt-36 scroll-mt-6 lg:mr-6 lg:mt-[230px]">
                <StartForm />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ---------- How it works: a real sequence ---------- */}
      <section id="how" className="mx-auto max-w-[1180px] scroll-mt-6 px-5 py-24 sm:px-8 sm:py-32">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <h2 className="display max-w-[12ch] text-[clamp(36px,4.4vw,60px)]">From wallet to verified statement.</h2>
          <ol className="grid gap-4">
            <Step n={1} title="Connect or paste your wallet" icon={<Wallet size={22} weight="light" />}>
              Phantom, Solflare, or any Solana address. Nothing to sign up for.
            </Step>
            <Step n={2} title="Every payment, priced in naira" icon={<span className="text-[18px]">₦</span>}>
              CoinGecko&rsquo;s rate at the hour each payment arrived. Swaps and transfers out are left out.
              <PricedRow />
            </Step>
            <Step n={3} title="Sign once, share anywhere" icon={<QrCode size={22} weight="light" />}>
              One signature from your wallet anchors the statement on Solana and prints a QR code on it.
            </Step>
          </ol>
        </div>
      </section>

      {/* ---------- The check: dark band with a light beam ---------- */}
      <div className="mx-auto max-w-[1320px] px-4 sm:px-5">
        <section
          id="verify"
          className="beam relative isolate scroll-mt-6 overflow-hidden rounded-[24px] text-on-dark sm:rounded-[32px]"
          aria-labelledby="verify-title"
        >
          <div className="grain absolute inset-0 -z-10" />
          <div className="grid items-center gap-12 px-6 py-20 sm:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:py-28">
            <div>
              <h2 id="verify-title" className="display max-w-[12ch] text-[clamp(36px,4.6vw,64px)]">
                Your landlord scans. Solana answers.
              </h2>
              <p className="mt-6 max-w-[44ch] text-[17px] leading-7 text-on-dark-soft">
                The code on the statement opens a page that re-reads every payment from the blockchain and checks it
                against the statement. Change one number and the check fails.
              </p>
            </div>
            <div className="relative mx-auto w-full max-w-[460px]">
              {hasAsset("scan-hand.jpg") ? <ScanPhoto /> : <PhoneVerify />}
            </div>
          </div>
        </section>
      </div>

      {/* ---------- Who it's for ---------- */}
      <section id="who" className="mx-auto max-w-[1320px] scroll-mt-6 px-4 py-24 sm:px-5 sm:py-32">
        <div className="relative isolate overflow-hidden rounded-[24px] sm:rounded-[32px]">
          <Slot
            file="lagos-dusk.jpg"
            alt="A bridge over the lagoon at dusk"
            className="absolute inset-0 -z-10 h-full w-full object-cover"
            fallback={<div className="field absolute inset-0 -z-10" />}
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
          <div className="grid min-h-[640px] items-end gap-8 px-6 py-10 sm:px-12 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
            <h2 className="display max-w-[12ch] text-[clamp(36px,4.6vw,64px)] text-white">
              Built for how Nigerians earn now.
            </h2>
            <ul className="glass-light grid gap-5 rounded-[24px] p-6 text-ink sm:p-8">
              <Use title="Renting a flat">Agents ask for six months of statements. Show what you actually earn.</Use>
              <Use title="Visa applications">Show steady monthly income in naira, every payment traceable.</Use>
              <Use title="Loans and credit">Give a lender proof they can check themselves, not a screenshot.</Use>
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- Footer ---------- */}
      <footer className="mx-auto max-w-[1180px] px-5 pb-12 sm:px-8">
        <div className="flex flex-col gap-10 border-t border-rule pt-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Wordmark className="text-naira" />
            <p className="mt-4 max-w-[46ch] text-[14px] leading-6 text-ink-soft">
              Eri is Yoruba for evidence. Payments are read from Solana mainnet. Your name stays on the page and never
              goes on chain.
            </p>
          </div>
          <div className="flex flex-col gap-2 text-[14px] text-ink-soft sm:items-end">
            <a href="#build" className="pill pill-ink h-11 text-[14px]">
              Build my statement
            </a>
            <p className="mt-2">
              Price data by{" "}
              <a href="https://www.coingecko.com/" className="underline underline-offset-4">
                CoinGecko
              </a>
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}

/** A sample statement peeking out behind the form, so the first screen shows what you get. */
function Step({
  n,
  title,
  icon,
  children,
}: {
  n: number;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-5 rounded-[24px] border border-rule bg-sheet p-6 sm:p-7">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-mist text-naira" aria-hidden="true">
        {icon}
      </span>
      <div>
        <p className="text-[13px] text-ink-soft">Step {n}</p>
        <h3 className="mt-1 text-[20px] font-medium tracking-tight">{title}</h3>
        <div className="mt-2 text-[15px] leading-6 text-ink-soft">{children}</div>
      </div>
    </li>
  );
}

function PricedRow() {
  return (
    <div className="figures mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-[14px] bg-mist px-4 py-3 text-[14px] text-ink">
      <span className="text-ink-soft">9 Dec, 03:28</span>
      <span>250 USDC at ₦1,363.64</span>
      <span className="font-medium">₦340,910.00</span>
    </div>
  );
}

/** The verify screen is baked into this photo (in true perspective) by scripts/bake_scan.py. */
function ScanPhoto() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/scan-hand.jpg"
      alt="A hand holding a phone over a printed Eri statement; the phone shows the statement is genuine and verified on Solana"
      className="block h-auto w-full rounded-[24px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]"
      loading="lazy"
    />
  );
}

function PhoneVerify() {
  return (
    <div className="w-[260px] rounded-[40px] border border-white/15 bg-white/5 p-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]">
      <div className="rounded-[30px] bg-sheet px-5 pb-7 pt-8 text-ink">
        <p className="text-[13px] text-ink-soft">eri verify</p>
        <p className="mt-4 text-[22px] font-medium leading-tight tracking-tight">This statement is genuine.</p>
        <p className="mt-2 text-[13px] leading-5 text-ink-soft">
          Issued by the owner of the wallet. 14 payments re-read from Solana just now.
        </p>
        <div className="stamp stamp-land mt-6 w-fit px-3 py-1.5 text-center text-[15px] font-semibold leading-5">
          Verified
          <br />
          <span className="text-[11px] font-medium">on Solana</span>
        </div>
        <div className="mt-6 grid gap-2 text-[12px]">
          <div className="flex justify-between border-b border-rule pb-2">
            <span className="text-ink-soft">Total</span>
            <span className="figures font-medium">₦1,824,600.00</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-soft">Period</span>
            <span>Jun to Nov 2026</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Use({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li>
      <h3 className="text-[18px] font-medium tracking-tight">{title}</h3>
      <p className="mt-1 text-[15px] leading-6 text-ink-soft">{children}</p>
    </li>
  );
}
