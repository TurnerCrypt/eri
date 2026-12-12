# Eri: proof of crypto income, in naira

**Eri** (Yoruba for *evidence*) turns the USDC, USDT and SOL paid into your Solana wallet into a naira statement of income that a landlord, bank or embassy can verify by scanning a QR code.

Built for the [Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail) (CoinGecko API × Solana), Consumer Apps track.

> Live app: https://eri-ng.vercel.app  
> Demo video (1 min): https://youtu.be/C-Fxs1eiUoQ

[![Eri demo video: proof of crypto income, in naira](https://img.youtube.com/vi/C-Fxs1eiUoQ/hqdefault.jpg)](https://youtu.be/C-Fxs1eiUoQ)

## The problem

Millions of Nigerians earn in crypto: freelancers, remote workers and creators paid in USDC on Solana. When they rent a flat, apply for a visa or ask for a loan, they're asked for **six months of bank statements in naira**. Crypto income can't be shown that way. Wallet screenshots are easy to fake, and nobody at the agent's office is going to read a block explorer.

## What Eri does

1. **Connect or paste a Solana wallet**, choose 3, 6 or 12 months.
2. Eri reads every incoming payment from the Solana blockchain and leaves out swaps, trades and transfers out (they aren't income).
3. Each payment is **priced in naira at the hour it arrived**, using CoinGecko's historical NGN prices.
4. You get a clean statement: total received, monthly average, income by month, and every payment with its date (WAT), sender, amount, rate and naira value.
5. **Leave out your own wallets.** Moving your own money isn't income, so you can tick senders that are you.
6. **Sign and anchor.** One small transaction from the same wallet writes the statement's fingerprint to Solana. This proves the statement was issued by the wallet's owner. The fee is under ₦1.
7. **Save as PDF** with a QR code. Anyone who scans it lands on a public verify page that re-reads the payments from the chain, re-prices them, and shows **Verified**, or flags the statement if anything was changed.

Your name is printed on the page only. **No personal data goes on chain.**

## How CoinGecko API is used

CoinGecko is the source of every naira figure:

| What | Endpoint |
| --- | --- |
| Hourly NGN price history for each asset across the statement period (fetched in 89-day windows to keep hourly granularity for 12-month statements) | `/coins/{id}/market_chart/range?vs_currency=ngn` |
| Mapping any Solana mint to a CoinGecko coin | `/coins/solana/contract/{mint}` |
| Long-tail tokens with no coin page: top Solana pool, then its hourly candle at the payment time, converted to naira | `/onchain/networks/solana/tokens/{mint}`, `/onchain/networks/solana/tokens/{mint}/pools`, `/onchain/networks/solana/pools/{pool}/ohlcv/hour` |

Every payment keeps a record of which price point was used (coin and timestamp, or pool, USD price and NGN/USD rate), so each naira value can be traced. Prices are attributed to CoinGecko on the statement and the verify page.

## How Solana is used

- **Reading income.** Signatures for the wallet, every token account it holds, and the derived associated token accounts of common stablecoins (so history is found even after an account is closed). Each transaction's balance changes are diffed per mint: a transaction counts as income only if the wallet gained and lost nothing. The counterparty is the account whose balance fell.
- **Wallet connection.** Solana Wallet Adapter (Wallet Standard: Phantom, Solflare, Backpack…).
- **Anchoring.** The holder signs a Memo Program transaction: `eri:v1|from|to|sha256|…`. The SHA-256 fingerprint covers the wallet, the period, any excluded senders, and every payment's signature, mint and exact amount.
- **Verification.** The verify page reads the anchor transaction, takes the **signer** as the statement's wallet (only its owner could have signed), rebuilds the statement from chain data and compares fingerprints.

## Run it locally

Needs Node.js 20 or later.

```bash
git clone <this repo>
cd eri
npm install
cp .env.example .env.local   # then add your CoinGecko key (and optionally an RPC URL)
npm run dev
```

Open http://localhost:3000, paste any Solana wallet that receives USDC, and build a statement. To anchor, connect that wallet with a little SOL for the fee.

**Busy wallets need your own Solana RPC.** With `SOLANA_RPC_URL` empty, Eri uses Solana's free public server, which allows only a handful of transaction reads a minute from one address. A wallet with a few payments builds in seconds; one with hundreds of transactions takes minutes or stops with a message asking for a shorter period. A free [Helius](https://www.helius.dev) RPC URL in `SOLANA_RPC_URL` removes that limit. Either way, the statement page shows live progress: accounts checked, transactions read, and any pause Solana asks for.

## Project layout

```
src/lib/solana.ts       reads incoming payments, reads anchor transactions
src/lib/coingecko.ts    CoinGecko client: NGN price series, mint lookup, onchain pool prices
src/lib/statement.ts    builds a statement, totals, fingerprint
src/lib/memo.ts         anchor memo format
src/app/api/statement   GET a statement for a wallet and period
src/app/api/anchor      blockhash + relay of the holder-signed anchor transaction
src/app/api/verify      verify an anchored statement
src/components/StatementSheet.tsx   the statement document (screen and print)
src/components/Guilloche.tsx        banknote-style pattern drawn from the fingerprint
```

## Limits, stated plainly

- A statement proves what the wallet **received** and that the wallet's owner issued it. It can't prove a payment was earned income rather than, say, a gift or a loan, so the holder can leave out their own wallets, and the verifier sees which senders were left out.
- Payments under ₦500 are treated as likely address-poisoning spam: listed, but not counted.
- Naira values follow CoinGecko's NGN rate for each asset at the hour of payment.
- Very busy wallets are capped at the most recent 600 transactions per statement (configurable).

## Screenshots

**Home.** Connect a wallet or paste an address, pick a period.

![Eri's home page: "Proof of income, in naira", with the statement form](docs/screenshots/1-home.jpg)

**A statement.** Every incoming payment is read from Solana and priced in naira with CoinGecko at the hour it arrived. The panel on the right anchors it on Solana.

![A six-month statement: ₦244,077.49 received in USDC, a month-by-month chart and each payment with its naira rate](docs/screenshots/2-statement.png)

**On a phone.** The same statement, and the verify page a landlord or bank sees after scanning the QR code: the statement is rebuilt from the blockchain and checked against the anchor.

<p align="center"><img src="docs/screenshots/3-phone.jpg" width="600" alt="On a phone: a statement, and the verify page saying the statement is genuine, with a Verified on Solana stamp"></p>
