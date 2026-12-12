import "server-only";

/** A pause an outside service asked for, so the progress screen can say who and how long. */
export type WaitSource = "solana" | "coingecko";

const listeners = new Set<(source: WaitSource, seconds: number) => void>();

export function onWait(fn: (source: WaitSource, seconds: number) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function announceWait(source: WaitSource, seconds: number) {
  for (const fn of listeners) fn(source, seconds);
}
