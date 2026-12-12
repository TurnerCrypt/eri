import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";

/** True when a generated asset has been dropped into public/images. */
export function hasAsset(file: string) {
  return fs.existsSync(path.join(process.cwd(), "public", "images", file));
}

/**
 * An image slot: shows /images/<file> once it exists (see ASSETS.md), and the CSS stand-in until then.
 */
export function Slot({
  file,
  alt,
  className,
  fallback,
}: {
  file: string;
  alt: string;
  className?: string;
  fallback: ReactNode;
}) {
  if (!hasAsset(file)) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/images/${file}`} alt={alt} className={className} loading="lazy" decoding="async" />;
}
