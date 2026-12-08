"use client";

import { useEffect, useRef } from "react";
import { AudioLines, BookOpen, Cpu, SearchCheck } from "lucide-react";
import { MetaLogo } from "@/components/brand/meta-logo";
import { WhatsAppBrandIcon } from "@/components/marketing/brand-icons";

const products = [
  { id: "whatsapp", label: "WhatsApp", description: "Conexão por QR code", Icon: WhatsAppBrandIcon, color: "text-emerald-400" },
  { id: "oficial", label: "WhatsApp oficial Meta", description: "WhatsApp Business Platform", Icon: MetaLogo, color: "text-blue-400" },
  { id: "ia", label: "Inteligência Artificial", description: "Modelos, texto e imagens", Icon: Cpu, color: "text-teal-300" },
  { id: "voz", label: "Voz e Áudio", description: "Geração e vozes privadas", Icon: AudioLines, color: "text-violet-400" },
  { id: "consultas", label: "Consultas e Pesquisa", description: "Dados, validações e busca", Icon: SearchCheck, color: "text-sky-400" },
] as const;

export type ApiDocsProduct = typeof products[number]["id"];

/** Product navigation stays outside each API's independently scrolling index. */
export function ApiDocsProductNavigation({ active, basePath = "", onWhatsApp }: {
  active: ApiDocsProduct;
  basePath?: string;
  onWhatsApp?: () => void;
}) {
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = strip.current;
    if (!nav) return;
    const revealSelected = () => {
      const selected = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!selected) return;
      const item = selected.getBoundingClientRect();
      const viewport = nav.getBoundingClientRect();
      if (item.left < viewport.left || item.right > viewport.right) {
        nav.scrollLeft += item.left - viewport.left - (viewport.width - item.width) / 2;
      }
    };
    revealSelected();
    const observer = new ResizeObserver(revealSelected);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [active]);

  return <div className="sticky top-[69px] z-40 border-y border-white/10 bg-[#080d14]/95 backdrop-blur-xl xl:top-[60px]">
    <nav ref={strip} aria-label="Escolher API" className="mx-auto flex max-w-[1760px] gap-2 overflow-x-auto px-4 py-3 sm:px-6 lg:px-8">
      {products.map(({ id, label, description, Icon, color }) => <a
        key={id}
        href={`${basePath}#${id}`}
        onClick={id === "whatsapp" ? onWhatsApp : undefined}
        aria-current={active === id ? "page" : undefined}
        className={`group flex min-h-14 shrink-0 items-center gap-3 rounded-xl border px-4 py-3 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 lg:flex-1 ${active === id ? "border-sky-300/40 bg-sky-300/10 text-white shadow-sm" : "border-transparent text-slate-300 hover:border-white/10 hover:bg-white/5 hover:text-white"}`}
      >
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 ${color}`}><Icon size={23} aria-hidden="true" /></span>
        <span className="whitespace-nowrap"><span className="block text-sm font-semibold">{label}</span><span className="mt-1 hidden text-[11px] text-slate-400 xl:block">{description}</span></span>
      </a>)}
    </nav>
  </div>;
}

export function ApiDocsTopics({ title, items, selected }: {
  title: string;
  items: ReadonlyArray<readonly [string, string]>;
  selected?: string;
}) {
  return <nav aria-label={`Tópicos de ${title}`} className="space-y-1">
    <p className="mb-3 px-3 font-mono text-[10px] uppercase tracking-widest text-slate-500">Nesta documentação</p>
    {items.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={selected === id ? "location" : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-3 text-sm transition focus-visible:outline-2 focus-visible:outline-sky-300 ${selected === id ? "bg-sky-300/10 font-semibold text-sky-100" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}><BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</a>)}
  </nav>;
}
