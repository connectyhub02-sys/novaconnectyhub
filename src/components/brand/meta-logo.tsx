import Image from "next/image";
import type { CSSProperties } from "react";

/** Decorative brand mark: keep the adjacent Meta label as the accessible name. */
export function MetaLogo({size = 20, className, style}: {size?: number; className?: string; style?: CSSProperties}) {
  return <Image src="/brand/meta-symbol.svg" width={size} height={size} alt="" aria-hidden="true" unoptimized className={className} style={{objectFit:"contain",flexShrink:0,...style}} />;
}
