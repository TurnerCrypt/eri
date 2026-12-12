/**
 * Banknote-style guilloché band. Its curves are drawn from the statement's fingerprint,
 * so every statement carries its own pattern and a changed statement looks different.
 */
export function Guilloche({
  seed,
  height = 150,
  lines = 26,
  className,
}: {
  seed: string;
  height?: number;
  lines?: number;
  className?: string;
}) {
  const W = 1000;
  const H = height;
  const hex = (seed || "0".repeat(64)).padEnd(64, "0");
  const n = (i: number) => parseInt(hex.slice(i * 2, i * 2 + 2), 16) / 255; // 0..1 from byte i

  const f1 = 0.006 + n(0) * 0.01;
  const f2 = 0.017 + n(1) * 0.02;
  const f3 = 0.002 + n(2) * 0.004;
  const a1 = H * (0.16 + n(3) * 0.12);
  const a2 = H * (0.06 + n(4) * 0.08);
  const a3 = H * (0.05 + n(5) * 0.06);
  const p1 = n(6) * Math.PI * 2;
  const p2 = n(7) * Math.PI * 2;
  const d1 = 0.08 + n(8) * 0.18;
  const d2 = 0.05 + n(9) * 0.15;

  const paths: string[] = [];
  for (let k = 0; k < lines; k++) {
    let d = "";
    for (let x = 0; x <= W; x += 5) {
      const y =
        H / 2 +
        a1 * Math.sin(x * f1 + p1 + k * d1) +
        a2 * Math.sin(x * f2 + p2 - k * d2) +
        a3 * Math.cos(x * f3 + k * 0.21);
      d += `${x === 0 ? "M" : "L"}${x},${y.toFixed(1)}`;
    }
    paths.push(d);
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={0.7} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
