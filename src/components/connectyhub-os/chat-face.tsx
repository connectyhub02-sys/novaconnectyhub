"use client";

import { useState } from "react";

const initials = (name: string) => name.replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "G";
const shades = [["#dcefe9", "#0f6b57"], ["#e9e3f6", "#5b3c9c"], ["#dfe8fb", "#1f4fb0"], ["#f3e9db", "#85551a"], ["#f8e1e8", "#9c2f58"], ["#dff0f5", "#0c6075"]] as const;
export const shade = (name: string) => shades[[...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) >>> 0, 7) % shades.length];

/** The photo of a group, channel or person, with initials when there is none. */
export function Face({ name, photo, size = 40 }: { name: string; photo?: string | null; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null), [background, color] = shade(name);
  // eslint-disable-next-line @next/next/no-img-element -- small public photo from our own storage
  if (photo && failed !== photo) return <img src={photo} alt="" loading="lazy" width={size} height={size} onError={() => setFailed(photo)} className="shrink-0 rounded-full bg-slate-100 object-cover" style={{ width: size, height: size }} />;
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-semibold" style={{ width: size, height: size, background, color, fontSize: Math.max(8, Math.round(size * .3)) }}>{initials(name)}</span>;
}
