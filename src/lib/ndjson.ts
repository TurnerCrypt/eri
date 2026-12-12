import "server-only";
import type { Progress } from "./types";

/**
 * Stream a long job as newline-delimited JSON: progress lines while it works, then one
 * `done` line with the answer (or an `error` line). The page reads it line by line.
 */
export function streamJob<T>(
  signal: AbortSignal,
  job: (report: (p: Progress) => void) => Promise<T>,
): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (o: object) => {
        if (!open) return;
        try {
          controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        } catch {
          open = false;
        }
      };
      // Keeps proxies from closing the connection during a long pause.
      const beat = setInterval(() => send({ t: "beat" }), 5000);
      try {
        send({ t: "done", value: await job((p) => send({ t: "progress", ...p })) });
      } catch (e) {
        if (!signal.aborted) console.error(e);
        send({ t: "error", error: e instanceof Error ? e.message : "Something went wrong reading the chain." });
      } finally {
        clearInterval(beat);
        open = false;
        try {
          controller.close();
        } catch {
          /* already closed by the client leaving */
        }
      }
    },
  });
  return new Response(body, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
