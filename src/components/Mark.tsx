/**
 * Eri's mark: Ẹ, the first letter of ẹ̀rí (Yoruba for evidence).
 * A block E with one round shoulder and a short middle arm; the under-dot doubles as the seal.
 */
export const MARK_E =
  "M26 4H54V13H29a3 3 0 0 0 0 6H48V29H29a3 3 0 0 0 0 6H54V44H14a4 4 0 0 1-4-4V20A16 16 0 0 1 26 4Z";

export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <path d={MARK_E} fill="currentColor" />
      <circle cx="32" cy="55" r="5.5" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[19px] font-semibold tracking-tight ${className}`}>
      <Mark className="h-7 w-7" />
      Eri
    </span>
  );
}
