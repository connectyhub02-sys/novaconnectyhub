"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { iconTones } from "@/lib/ui/icon-tones";
import { resolveLabelIcon } from "@/lib/ui/label-icons";

export type PanelTabItem<T extends string> = {
  id: T;
  label: string;
  /** Rótulo curto para telas estreitas. */
  shortLabel?: string;
  icon?: LucideIcon;
  mark?: React.ReactNode;
  /** Cor do ícone (pela função do assunto). Sem ela, o ícone acompanha o texto. */
  iconColor?: string;
  hidden?: boolean;
};

/**
 * Menu e submenu das telas do painel, no mesmo modelo do WhatsApp oficial.
 * - variant "menu": abas sublinhadas (primeiro nível da tela).
 * - variant "sub": pílulas (segundo nível, dentro de uma aba).
 * Os dois descem para a linha de baixo quando não cabem: nenhuma aba fica escondida e não há rolagem.
 */
export function PanelTabs<T extends string>({
  items,
  value,
  onChange,
  variant = "menu",
  label,
  className,
  id,
}: {
  items: Array<PanelTabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  variant?: "menu" | "sub";
  label: string;
  className?: string;
  id?: string;
}) {
  // Ícone e cor seguem o padrão do painel: quem não informa recebe pelo nome da aba.
  const visible = items.filter((item) => !item.hidden).map((item) => {
    const resolved = resolveLabelIcon(item.label);
    return {
      ...item,
      icon: item.icon ?? resolved?.icon,
      iconColor: item.iconColor ?? (resolved ? iconTones[resolved.tone].color : item.icon ? iconTones.neutro.color : undefined),
    };
  });
  if (variant === "sub") {
    // Um submenu com uma opção só não ajuda a escolher nada.
    if (visible.length < 2) return null;
    return (
      <nav id={id} aria-label={label} className={cn("flex flex-wrap gap-1.5 pb-1", className)}>
        {visible.map((item) => {
          const active = item.id === value;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => onChange(item.id)}
              className={cn(
                "ch-tight inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition",
                active
                  ? "border-blue-200 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900",
              )}
            >
              {item.mark ?? (Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" style={item.iconColor ? { color: item.iconColor } : undefined} /> : null)}
              {item.label}
            </button>
          );
        })}
      </nav>
    );
  }
  return (
    <nav id={id} aria-label={label} className={cn("flex flex-wrap gap-x-3.5 gap-y-1 border-b border-slate-200", className)}>
      {visible.map((item) => {
        const active = item.id === value;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onChange(item.id)}
            className={cn(
              "-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 pb-2 pt-1 text-sm font-medium transition",
              active ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-blue-600",
            )}
          >
            {item.mark ?? (Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" style={item.iconColor ? { color: item.iconColor } : undefined} /> : null)}
            {item.shortLabel ? (
              <>
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </>
            ) : item.label}
          </button>
        );
      })}
    </nav>
  );
}

/** Lê a aba/subaba do endereço (?aba=...&sub=...) uma vez, no navegador. */
export function readPanelTabParam(name: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(name);
}

/** Grava a aba/subaba no endereço sem recarregar, para o Voltar e os links diretos funcionarem. */
export function writePanelTabParams(values: Record<string, string | null>) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const search = params.toString();
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
}

/** Ícone colorido de uma aba pelo nome dela, para abas que não usam o PanelTabs. */
export function LabelIcon({ label, className = "h-4 w-4" }: { label: string; className?: string }) {
  const resolved = resolveLabelIcon(label);
  if (!resolved) return null;
  const Icon = resolved.icon;
  return <Icon className={cn("shrink-0", className)} aria-hidden="true" style={{ color: iconTones[resolved.tone].color }} />;
}
