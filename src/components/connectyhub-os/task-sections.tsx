"use client";

import { useEffect, useSyncExternalStore } from "react";
import { socialPath } from "@/lib/social/policy";
import { Activity, BarChart3, Bell, CircleDollarSign, History, Megaphone, Zap } from "lucide-react";
import { InstagramBrandIcon, WhatsAppBrandIcon, MessengerBrandIcon } from "@/components/marketing/brand-icons";
import { cn } from "@/lib/utils";

const groups = [
  { title:"Relacionamento", items:[
    { id:"relacionamento", label:"Retomar conversas", icon: <WhatsAppBrandIcon size={18}/> },
    { id:"status", label:"Status dos leads", icon: <WhatsAppBrandIcon size={18}/> },
    { id:"promocoes", label:"Promoções", icon:<Megaphone className="size-4 text-violet-600"/> },
    { id:"pedidos", label:"Avisos de pedidos", icon:<Bell className="size-4 text-amber-600"/> },
  ]},
  { title:"Instagram e Facebook", items:[
    { id:"direct", label:"Direct e Messenger", icon:<><InstagramBrandIcon size={17}/><MessengerBrandIcon size={17}/></> },
  ]},
  { title:"Acompanhamento", items:[
    { id:"atividade", label:"Atividade ao vivo", icon:<Activity className="size-4 text-emerald-600"/> },
    { id:"resultados", label:"Resultados", icon:<BarChart3 className="size-4 text-blue-600"/> },
  ]},
  { adminOnly:true, title:"Plataforma · Admin", items:[
    { id:"fluxos", label:"Fluxos e carrinho", icon:<Zap className="size-4 text-violet-600"/> },
    { id:"financeiro", label:"Cobrança e renovação", icon:<CircleDollarSign className="size-4 text-emerald-600"/> },
    { id:"historico", label:"Histórico e eventos", icon:<History className="size-4 text-sky-600"/> },
  ]},
] as const;

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => { window.removeEventListener("hashchange", listener); window.removeEventListener("popstate", listener); };
}

export function selectTaskSection(id: string) {
  const url = new URL(window.location.href);
  url.hash = id;
  url.searchParams.delete("origem");
  window.history.pushState(null, "", url);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function useAutomationMenu(platform: boolean) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1) ||
    (new URLSearchParams(window.location.search).get("origem") === "plataforma" ? "fluxos" : ""), () => "");
  const sections = groups.filter(group => platform || !("adminOnly" in group && group.adminOnly));
  // Comments moved to Redes sociais; saved links to the old sections follow them there.
  const moved = ["comentarios", "respostas", "redes-sociais"].includes(hash);
  useEffect(() => { if (moved) window.location.replace(socialPath(platform ? "admin" : "client", "comentarios")); }, [moved, platform]);
  const key = hash;
  const active = sections.flatMap(group => [...group.items]).find(item => item.id === key) ?? groups[0].items[0];
  const menu = <nav aria-label="Seções de automações" className="min-w-0 self-start rounded-2xl border border-slate-200 bg-white p-2 shadow-sm @4xl:sticky @4xl:top-4 @4xl:max-h-[calc(100dvh-7rem)] @4xl:overflow-y-auto">
    <label className="flex items-center gap-2 px-2 @4xl:hidden">
      <span className="flex shrink-0 gap-1" aria-hidden="true">{active.icon}</span>
      <select aria-label="Seção de automações" className="h-10 min-w-0 grow bg-white text-sm font-semibold text-slate-900"
        value={active.id} onChange={e=>selectTaskSection(e.target.value)}>
        {sections.map(group=><optgroup key={group.title} label={group.title}>{group.items.map(item=>
          <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>)}
      </select>
    </label>
    <div className="hidden divide-y divide-slate-100 @4xl:block">
      {sections.map(group=><div key={group.title} className="space-y-0.5 py-2">
        <h2 className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{group.title}</h2>
        {group.items.map(item=><button key={item.id} type="button" aria-current={active.id===item.id?"page":undefined}
          onClick={()=>selectTaskSection(item.id)}
          className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
            active.id===item.id?"bg-blue-50 text-blue-800":"text-slate-700 hover:bg-slate-50")}>
          <span aria-hidden="true" className="inline-flex shrink-0 gap-0.5">{item.icon}</span>{item.label}
        </button>)}
      </div>)}
    </div>
  </nav>;
  return {menu, section:active.id};
}
