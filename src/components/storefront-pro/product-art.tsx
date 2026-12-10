import type { StorefrontProProduct, StorefrontProProductArt } from "@/lib/storefront-pro/types";

// Arte vetorial dos produtos da demonstração (substitui fotos reais de produto).
export function ProductArt({ art, className }: { art: StorefrontProProductArt; className?: string }) {
  const { shape, color, accent, label } = art;
  const light = isLight(color);
  const ink = light ? "#111827" : "#ffffff";
  const gid = `g-${shape}-${color.replace("#", "")}-${accent.replace("#", "")}`;

  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={label}>
      <defs>
        <linearGradient id={gid} x1="0" x2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="0.55" stopColor={shade(color, light ? -6 : 18)} />
          <stop offset="1" stopColor={shade(color, light ? -14 : -10)} />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="182" rx="58" ry="7" fill="#000" opacity="0.12" />
      {shape === "tub" && (
        <g>
          <rect x="50" y="36" width="100" height="18" rx="6" fill={shade(color, light ? -20 : -25)} />
          <rect x="46" y="50" width="108" height="128" rx="14" fill={`url(#${gid})`} />
          <rect x="46" y="86" width="108" height="52" fill={accent} opacity="0.95" />
          <text x="100" y="112" textAnchor="middle" fontSize="15" fontWeight="800" fill={isLight(accent) ? "#111827" : "#fff"} fontFamily="system-ui">{label}</text>
          <text x="100" y="129" textAnchor="middle" fontSize="8" fill={isLight(accent) ? "#111827" : "#fff"} opacity="0.8" fontFamily="system-ui">ATLAS NUTRITION</text>
          <rect x="56" y="58" width="10" height="110" rx="5" fill="#fff" opacity="0.12" />
        </g>
      )}
      {shape === "jar" && (
        <g>
          <rect x="62" y="44" width="76" height="20" rx="5" fill={accent} />
          <rect x="54" y="60" width="92" height="118" rx="16" fill={`url(#${gid})`} stroke={light ? "#d1d5db" : "none"} />
          <rect x="54" y="92" width="92" height="50" fill={accent} opacity="0.9" />
          <text x="100" y="121" textAnchor="middle" fontSize="13" fontWeight="800" fill={isLight(accent) ? "#111827" : "#fff"} fontFamily="system-ui">{label}</text>
          <rect x="62" y="68" width="8" height="100" rx="4" fill="#fff" opacity="0.18" />
        </g>
      )}
      {shape === "bottle" && (
        <g>
          <rect x="78" y="28" width="44" height="20" rx="5" fill={shade(color, -30)} />
          <path d="M70 52 Q70 46 78 46 H122 Q130 46 130 52 L136 70 V170 Q136 178 128 178 H72 Q64 178 64 170 V70 Z" fill={`url(#${gid})`} />
          <rect x="64" y="90" width="72" height="56" fill={accent} opacity="0.95" />
          <text x="100" y="122" textAnchor="middle" fontSize="13" fontWeight="800" fill={isLight(accent) ? "#111827" : "#fff"} fontFamily="system-ui">{label}</text>
          <rect x="72" y="74" width="7" height="92" rx="3.5" fill="#fff" opacity="0.15" />
        </g>
      )}
      {shape === "box" && (
        <g>
          <path d="M40 66 L120 50 L160 66 L80 82 Z" fill={shade(color, 22)} />
          <path d="M40 66 L80 82 V172 L40 156 Z" fill={shade(color, -18)} />
          <path d="M80 82 L160 66 V156 L80 172 Z" fill={`url(#${gid})`} />
          <text x="120" y="122" textAnchor="middle" fontSize="11" fontWeight="800" fill={ink} fontFamily="system-ui" transform="rotate(-11 120 122)">{label}</text>
          <rect x="92" y="130" width="56" height="6" rx="3" fill={accent} opacity="0.8" transform="rotate(-11 120 133)" />
        </g>
      )}
      {shape === "shaker" && (
        <g>
          <rect x="84" y="22" width="32" height="14" rx="4" fill={accent} />
          <path d="M66 40 H134 L128 60 H72 Z" fill={shade(color, -15)} />
          <path d="M72 60 H128 L122 176 Q121 180 116 180 H84 Q79 180 78 176 Z" fill={`url(#${gid})`} />
          <rect x="74" y="96" width="52" height="34" fill={accent} opacity="0.92" />
          <text x="100" y="118" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="system-ui">{label}</text>
        </g>
      )}
    </svg>
  );
}

function hexToRgb(hex: string) {
  const v = hex.replace("#", "");
  const n = parseInt(v.length === 3 ? v.split("").map((c) => c + c).join("") : v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function isLight(hex: string) {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

function shade(hex: string, percent: number) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (percent / 100) * 255)));
  return `#${[f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Foto real do produto (catálogo), arte da demonstração ou um marcador neutro. */
export function ProductImage({ product, className, index = 0 }: { product: Pick<StorefrontProProduct, "art" | "imageUrls" | "name">; className?: string; index?: number }) {
  const url = product.imageUrls?.[index] ?? product.imageUrls?.[0];
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={product.name} loading="lazy" className={`${className ?? ""} object-contain`} />;
  }
  if (product.art) return <ProductArt art={product.art} className={className} />;
  return (
    <span className={`${className ?? ""} grid place-items-center text-gray-300`} aria-label={product.name} role="img">
      <svg viewBox="0 0 24 24" className="size-1/3 max-h-16 max-w-16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></svg>
    </span>
  );
}
