"use client";

import { Panel } from "./panel-primitives";
import type { NicheCount } from "@/lib/admin/customer-niches";

/** How many companies each niche has; choosing one filters the customer list below. */
export function CustomerNichesPanel({ niches, selected, onSelect }: { niches: NicheCount[]; selected: string | null; onSelect: (id: string | null) => void }) {
  const total = niches.reduce((sum, item) => sum + item.total, 0);
  if (!total) return null;
  const chip = (active: boolean) => `min-w-0 rounded-lg border px-3 py-1.5 text-left text-[13px] ${active ? "border-blue-600 bg-blue-600 text-white" : "hover:border-blue-400"}`;
  return (
    <Panel className="mb-5" title="Clientes por ramo" eyebrow="empresas">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Filtrar clientes por ramo">
        <button type="button" aria-pressed={!selected} className={chip(!selected)} style={selected ? { borderColor: "var(--ch-border)" } : undefined} onClick={() => onSelect(null)}>
          <span className="block font-semibold">Todos</span><span className="block text-[12px] opacity-80">{total} empresa{total === 1 ? "" : "s"}</span></button>
        {niches.map(item => <button type="button" key={item.id} aria-pressed={selected === item.id} className={chip(selected === item.id)} style={selected === item.id ? undefined : { borderColor: "var(--ch-border)" }}
          onClick={() => onSelect(selected === item.id ? null : item.id)}>
          <span className="block truncate font-semibold">{item.label}</span>
          <span className="block truncate text-[12px] opacity-80">{item.total} empresa{item.total === 1 ? "" : "s"} · {item.active} com plano ativo</span></button>)}
      </div>
    </Panel>
  );
}
