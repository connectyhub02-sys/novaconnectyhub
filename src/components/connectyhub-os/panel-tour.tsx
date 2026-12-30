"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { TourStop } from "@/lib/company-profile/journey";
import { uiPrimaryButton, uiSecondaryButton } from "./ui-kit";

type Box = { top: number; left: number; width: number; height: number };

/** Walks through the real pages, pointing at each menu entry. Always optional and can be repeated. */
export function PanelTour({ stops, index, onMove, onClose }: { stops: TourStop[]; index: number; onMove: (index: number) => void; onClose: (done: boolean) => void }) {
  const router = useRouter(), pathname = usePathname(), stop = stops[index], last = index === stops.length - 1;
  const [box, setBox] = useState<Box | null>(null);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { if (pathname !== stop.href) router.push(stop.href); }, [pathname, router, stop.href]);
  useEffect(() => {
    let scrolled = false;
    const measure = () => {
      const target = [...document.querySelectorAll<HTMLElement>(`[data-connecty-shell-sidebar] a[href="${stop.href}"]`)].filter(item => item.getClientRects().length).at(-1);
      if (!target) return setBox(null);
      if (!scrolled) { target.scrollIntoView({ block: "nearest" }); scrolled = true; }
      const r = target.getBoundingClientRect();
      setBox(now => now && now.top === r.top && now.left === r.left && now.width === r.width ? now : { top: r.top, left: r.left, width: r.width, height: r.height });
    };
    // Pages and menus settle after the navigation; a light check keeps the mark in place.
    const first = requestAnimationFrame(measure), timer = setInterval(measure, 400);
    window.addEventListener("resize", measure);
    return () => { cancelAnimationFrame(first); clearInterval(timer); window.removeEventListener("resize", measure); };
  }, [stop.href, pathname]);
  useEffect(() => { card.current?.focus({ preventScroll: true }); }, [index, pathname]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const top = box ? Math.max(12, Math.min(box.top + box.height / 2 - 40, window.innerHeight - 240)) : 0;
  return <div className="pointer-events-none fixed inset-0 z-[9990]">
    {box ? <span aria-hidden="true" className="absolute rounded-xl ring-4 ring-blue-500 transition-all duration-300 motion-reduce:transition-none" style={{ top: box.top - 2, left: box.left - 2, width: box.width + 4, height: box.height + 4 }} /> : null}
    <div ref={card} role="dialog" aria-label={`Orientação: ${stop.title}`} tabIndex={-1}
      className={`pointer-events-auto absolute rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl outline-none ${box ? "w-80" : "inset-x-3 bottom-3 sm:left-auto sm:w-96"}`}
      style={box ? { top, left: box.left + box.width + 18 } : { marginBottom: "env(safe-area-inset-bottom)" }}>
      {box ? <span aria-hidden="true" className="absolute -left-2 size-4 rotate-45 border-b border-l border-slate-200 bg-white" style={{ top: Math.max(14, Math.min(box.top + box.height / 2 - top - 8, 150)) }} /> : null}
      <p className="text-xs font-medium text-slate-500">{index + 1} de {stops.length}</p>
      <h2 className="mt-0.5 text-base font-semibold">{stop.title}</h2>
      <p aria-live="polite" className="mt-1 text-sm leading-6 text-slate-600">{stop.body}</p>
      <div className="mt-3 flex items-center gap-2">
        {last ? null : <button type="button" className="mr-auto py-2 text-sm font-medium text-slate-500 hover:text-slate-800" onClick={() => onClose(false)}>Pular</button>}
        {index ? <button type="button" className={`${uiSecondaryButton} ${last ? "mr-auto" : ""}`} onClick={() => onMove(index - 1)}><ArrowLeft className="size-4" />Anterior</button> : null}
        <button type="button" className={uiPrimaryButton} onClick={() => last ? onClose(true) : onMove(index + 1)}>{last ? "Concluir" : "Próximo"}{last ? null : <ArrowRight className="size-4" />}</button>
      </div>
    </div>
  </div>;
}
