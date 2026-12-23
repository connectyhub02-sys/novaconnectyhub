"use client";

import type { ReactNode } from "react";
import { CircleHelp, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { iconTones, type IconTone } from "@/lib/ui/icon-tones";
import { cn } from "@/lib/utils";

/** Controles do editor de comportamento. Use estes em vez de um checkbox próprio: o tema do painel pinta o fundo de todo <input>. */
export function InfoHint({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          aria-label={text}
          className="inline-flex shrink-0 cursor-help items-center align-middle outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/45"
          role="button"
          tabIndex={0}
        >
          <CircleHelp className="h-3.5 w-3.5 text-current opacity-70 transition hover:opacity-100" />
        </span>
      </TooltipTrigger>
      <TooltipContent
        align="center"
        className="z-[1000] max-w-[280px] border border-slate-200 bg-white px-3 py-2 text-left font-sans text-sm normal-case leading-5 tracking-normal text-slate-950 shadow-[0_16px_40px_rgba(15,23,42,0.16)] ring-1 ring-slate-950/5 [&>svg]:bg-white [&>svg]:fill-white"
        collisionPadding={16}
        data-connecty-infohint="true"
        side="top"
        sideOffset={8}
      >
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

export function ToggleSwitch({ checked, small = false }: { checked: boolean; small?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("relative shrink-0 rounded-full transition", small ? "h-4 w-7" : "h-5 w-9", checked ? "bg-blue-600" : "bg-slate-300")}>
      <span className={cn("absolute rounded-full bg-white transition", small ? "top-0.5 h-3 w-3" : "top-1 h-3 w-3", checked ? (small ? "left-3.5" : "left-5") : (small ? "left-0.5" : "left-1"))} />
    </span>
  );
}

/** Interruptor padrão do editor: azul quando ligado, cinza quando desligado. `compact` vira um chip. */
export function ToggleTile({
  icon: Icon,
  tone = "neutro",
  label,
  description,
  checked,
  disabled = false,
  compact = false,
  onChange,
}: {
  icon: LucideIcon;
  /** Cor do ícone pela função; o estado fica no interruptor. */
  tone?: IconTone;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  compact?: boolean;
  onChange: () => void;
}) {
  if (compact) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onChange}
        aria-pressed={checked}
        className={cn(
          "inline-flex min-h-9 items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-55",
          checked ? "border-blue-300 bg-blue-50 text-blue-800" : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/60",
        )}
      >
        <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full transition", checked ? "" : "opacity-60")} style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}>
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span>{label}</span>
        {description ? <InfoHint text={description} /> : null}
        <ToggleSwitch checked={checked} small />
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onChange}
      aria-pressed={checked}
      className={cn(
        "flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-55",
        checked ? "border-blue-200 bg-blue-50/70" : "border-slate-200 bg-white hover:bg-slate-50",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg transition", checked ? "" : "opacity-60")} style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 text-sm font-semibold leading-4 text-slate-900">{label}</span>
        {description ? <InfoHint text={description} /> : null}
      </span>
      <ToggleSwitch checked={checked} />
    </button>
  );
}

/** Cartão de um ajuste: ícone colorido pela função, título e o controle embaixo. */
export function FieldCard({ icon: Icon, tone = "neutro", title, help, className, children }: {
  icon?: LucideIcon;
  tone?: IconTone;
  title: string;
  help?: string;
  className?: string;
  children: ReactNode;
}) {
  const color = iconTones[tone];
  return (
    <div className={cn("grid content-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3", className)}>
      <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        {Icon ? (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: color.soft, color: color.color }}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
        {title}
        {help ? <InfoHint text={help} /> : null}
      </span>
      {children}
    </div>
  );
}
