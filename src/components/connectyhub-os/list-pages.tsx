"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Page numbers to show: first, last and the ones around the current page; 0 marks a gap. */
export function pageNumbers(page: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const from = Math.max(2, Math.min(page - 1, total - 4)), to = Math.min(total - 1, Math.max(page + 1, 5));
  return [1, ...(from > 2 ? [0] : []), ...Array.from({ length: to - from + 1 }, (_, i) => from + i), ...(to < total - 1 ? [0] : []), total];
}

/** Numbered pages under a list: previous, 1 2 3, next, and which items are on screen. */
export function ListPages({ page, perPage, count, noun, onChange }: { page: number; perPage: number; count: number; noun: string; onChange: (page: number) => void }) {
  const total = Math.max(1, Math.ceil(count / perPage));
  if (total < 2) return null;
  const box = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-sm font-semibold", idle = "border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40";
  return <nav aria-label={`Páginas de ${noun}`} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
    <p aria-live="polite" className="text-xs text-slate-600">Mostrando {(page - 1) * perPage + 1} a {Math.min(count, page * perPage)} de {count} {noun}</p>
    <div className="flex flex-wrap items-center gap-1">
      <button type="button" aria-label="Página anterior" disabled={page === 1} onClick={() => onChange(page - 1)} className={`${box} ${idle}`}><ChevronLeft size={16}/></button>
      {pageNumbers(page, total).map((n, i) => n === 0 ? <span key={`gap${i}`} className="px-1 text-slate-500">…</span>
        : <button key={n} type="button" aria-label={`Página ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => onChange(n)} className={`${box} ${n === page ? "bg-blue-600 text-white" : idle}`}>{n}</button>)}
      <button type="button" aria-label="Próxima página" disabled={page === total} onClick={() => onChange(page + 1)} className={`${box} ${idle}`}><ChevronRight size={16}/></button>
    </div>
  </nav>;
}
