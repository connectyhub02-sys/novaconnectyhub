"use client";

import ui from "./docs-workspace.module.css";
import { useEffect, useRef } from "react";
import { AudioLines, BookOpen, Cpu, ChartNoAxesCombined, SearchCheck } from "lucide-react";
import { MetaLogo } from "@/components/brand/meta-logo";
import { WhatsAppBrandIcon } from "@/components/marketing/brand-icons";

const products = [
  { id: "whatsapp", label: "WhatsApp", description: "Conexão por QR code", Icon: WhatsAppBrandIcon, color: "text-emerald-400" },
  { id: "oficial", label: "API oficial Meta", description: "WhatsApp, Instagram e Facebook", Icon: MetaLogo, color: "text-blue-400" },
  { id: "integracoes", label: "Google, YouTube e Bing", description: "Relatórios e publicação", Icon: ChartNoAxesCombined, color: "text-cyan-300" },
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

  return <nav className={ui.tabs} ref={strip} aria-label="Escolher API">
      {products.map(({ id, label, description, Icon, color }) => <a
        key={id}
        href={`${basePath}#${id}`}
        onClick={id === "whatsapp" ? onWhatsApp : undefined}
        aria-current={active === id ? "page" : undefined}
        title={description}
      >
        <span className={color}><Icon size={20} aria-hidden="true" /></span>
        {label}
      </a>)}
    </nav>;
}

export function ApiDocsTopics({ title, items, selected }: {
  title: string;
  items: ReadonlyArray<readonly [string, string]>;
  selected?: string;
}) {
  return <nav aria-label={`Tópicos de ${title}`} className={ui.topics}>
    <p className="mb-3 px-3 font-mono text-[10px] uppercase tracking-widest text-slate-500">Tópicos</p>
    {items.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={selected === id ? "location" : undefined} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-3 text-sm transition focus-visible:outline-2 focus-visible:outline-sky-300 ${selected === id ? "bg-sky-300/10 font-semibold text-sky-100" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}><BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</a>)}
  </nav>;
}
