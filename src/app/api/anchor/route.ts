import { VersionedTransaction, Transaction } from "@solana/web3.js";
import { connection } from "@/lib/solana";

export const maxDuration = 60;

/** A fresh blockhash for the anchor transaction the holder is about to sign. */
export async function GET() {
  const { blockhash, lastValidBlockHeight } = await connection().getLatestBlockhash("confirmed");
  return Response.json({ blockhash, lastValidBlockHeight });
}

/** Submit the holder-signed anchor transaction and wait for confirmation. */
export async function POST(req: Request) {
  const { tx, lastValidBlockHeight } = (await req.json()) as {
    tx: string;
    blockhash: string;
    lastValidBlockHeight: number;
  };
  const bytes = Buffer.from(tx, "base64");
  // Accept both legacy and versioned transactions; just make sure it is signed.
  let signed = false;
  try {
    signed = Transaction.from(bytes).signatures.some((s) => s.signature);
  } catch {
    signed = VersionedTransaction.deserialize(bytes).signatures.length > 0;
  }
  if (!signed) return Response.json({ error: "The transaction is not signed." }, { status: 400 });

  const conn = connection();
  try {
    const signature = await conn.sendRawTransaction(bytes, { skipPreflight: false, maxRetries: 5 });
    // Poll for the result rather than hold a websocket open: a serverless function can't count on one.
    const stopAt = Date.now() + 50_000;
    for (let i = 0; Date.now() < stopAt; i++) {
      const st = (await conn.getSignatureStatuses([signature])).value[0];
      if (st?.err) return Response.json({ error: "Solana rejected the anchor transaction." }, { status: 502 });
      if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") {
        return Response.json({ signature });
      }
      if (i % 4 === 3 && (await conn.getBlockHeight("confirmed")) > lastValidBlockHeight) {
        return Response.json({ error: "The transaction expired before it landed. Try again." }, { status: 502 });
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    return Response.json(
      { error: "Solana hasn't confirmed the anchor yet. Check your wallet's activity before signing again." },
      { status: 504 },
    );
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Could not send the transaction." }, { status: 502 });
  }
}
