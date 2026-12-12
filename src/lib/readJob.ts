import type { Progress } from "./types";

/** Read a streamed job from the server: progress as it comes, then the answer. */
export async function readJob<T>(url: string, onProgress: (p: Progress) => void, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || "Could not reach Eri's server. Check your connection and try again.");
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const m = JSON.parse(line);
      if (m.t === "progress") {
        delete m.t;
        onProgress(m as Progress);
      } else if (m.t === "done") return m.value as T;
      else if (m.t === "error") throw new Error(m.error);
    }
  }
  throw new Error("The connection closed before Eri finished. Try again.");
}
