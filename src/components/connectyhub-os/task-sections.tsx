"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CalendarDays, CircleDollarSign, Clock3, Gift, MessageCircle, MessagesSquare, ShoppingBag, Zap } from "lucide-react";
import type { PanelArea } from "@/lib/ui/panel-theme";

const objectives: Record<string, { area: PanelArea; icon: typeof Zap }> = {
  relacionamento: { area: "service", icon: MessageCircle },
  "redes-sociais": { area: "service", icon: MessagesSquare },
  whatsapp: { area: "service", icon: MessagesSquare },
  pedidos: { area: "business", icon: ShoppingBag },
  agenda: { area: "overview", icon: CalendarDays },
  ofertas: { area: "business", icon: Gift },
  fluxos: { area: "automation", icon: Zap },
  financeiro: { area: "business", icon: CircleDollarSign },
  historico: { area: "system", icon: Clock3 },
};

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => { window.removeEventListener("hashchange", listener); window.removeEventListener("popstate", listener); };
}
export function selectTaskSection(id: string) {
  const url = new URL(window.location.href);
  url.hash = id;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** All editors stay mounted: switching objectives never discards an unsaved draft. */
export function TaskSections({ label, sections }: {
  label: string;
  sections: { id: string; aliases?: string[]; title: string; description: string; content: ReactNode }[];
}) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const active = sections.find(section => section.id === hash || section.aliases?.includes(hash))?.id ?? sections[0]?.id;
  return <div className="space-y-4">
    <nav aria-label={label} className="flex gap-5 overflow-x-auto border-b border-slate-200 [scrollbar-width:none]">
      {sections.map(section => { const objective = objectives[section.id] ?? { area: "automation" as const, icon: Zap }; const Icon = objective.icon; const isActive = active === section.id; return <button key={section.id} type="button" aria-current={isActive ? "true" : undefined}
        aria-controls={`task-${section.id}`} onClick={() => selectTaskSection(section.id)} title={section.description}
        className={cn("-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-sm font-medium transition", isActive ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-blue-600")}>
        <Icon size={16} aria-hidden="true" />{section.title}
      </button>; })}
    </nav>
    {sections.map(section => <section key={section.id} id={`task-${section.id}`} aria-label={section.title} hidden={active !== section.id} className="space-y-4">{section.content}</section>)}
  </div>;
}
