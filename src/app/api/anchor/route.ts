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
  const { tx, blockhash, lastValidBlockHeight } = (await req.json()) as {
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
    const res = await conn.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed");
    if (res.value.err) return Response.json({ error: "Solana rejected the anchor transaction." }, { status: 502 });
    return Response.json({ signature });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Could not send the transaction." }, { status: 502 });
  }
}
