const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});
const nairaWhole = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const fmtNgn = (n: number) => naira.format(n);
export const fmtNgnWhole = (n: number) => nairaWhole.format(n);
export const fmtUsd = (n: number) => usd.format(n);

export function fmtAmount(s: string | number) {
  const n = typeof s === "string" ? Number(s) : s;
  return n.toLocaleString("en-NG", { maximumFractionDigits: n < 1 ? 6 : 4 });
}

// Nigerian documents use West Africa Time.
const TZ = "Africa/Lagos";
export function fmtDate(unix: number) {
  return new Date(unix * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TZ,
  });
}
export function fmtDateTime(unix: number) {
  return new Date(unix * 1000).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}
export function fmtTime(unix: number) {
  return new Date(unix * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}
export function fmtMonth(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
}

export const short = (a: string, n = 4) => `${a.slice(0, n)}…${a.slice(-n)}`;
export const txUrl = (sig: string) => `https://solscan.io/tx/${sig}`;
export const accountUrl = (a: string) => `https://solscan.io/account/${a}`;
