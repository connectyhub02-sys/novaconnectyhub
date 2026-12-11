// Sem "use client": também é usado por componentes de servidor (ícones passados como props).
/**
 * Componentes únicos do padrão visual do painel ConnectyHub (plano de redesenho de 11/12/2026).
 * Regras: cartões brancos com borda fina, sem degradê; azul da marca para ação; cor do grupo só no
 * quadradinho do ícone; verde/amarelo/vermelho só para situação; uma frase de texto por bloco.
 */
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type UiTone = { color: string; soft: string };

/** Tons de ícone por assunto (mesmas cores dos grupos do menu lateral). */
export const uiTones = {
  blue: { color: "#2563EB", soft: "#EFF6FF" },
  slate: { color: "#475569", soft: "#F1F5F9" },
  teal: { color: "#0D9488", soft: "#F0FDFA" },
  amber: { color: "#D97706", soft: "#FFFBEB" },
  pink: { color: "#DB2777", soft: "#FDF2F8" },
  violet: { color: "#7C3AED", soft: "#F5F3FF" },
  indigo: { color: "#4F46E5", soft: "#EEF2FF" },
  fuchsia: { color: "#C026D3", soft: "#FDF4FF" },
  sky: { color: "#0284C7", soft: "#F0F9FF" },
} satisfies Record<string, UiTone>;
export type UiToneName = keyof typeof uiTones;

export const uiCard = "rounded-2xl border border-slate-200 bg-white shadow-sm";
export const uiPrimaryButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50";
export const uiSecondaryButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

export function IconTile({ icon: Icon, tone = "blue", size = "md" }: { icon: LucideIcon; tone?: UiToneName; size?: "sm" | "md" | "lg" }) {
  const t = uiTones[tone];
  const box = size === "lg" ? "size-14 rounded-2xl" : size === "sm" ? "size-8 rounded-lg" : "size-10 rounded-xl";
  const glyph = size === "lg" ? "size-7" : size === "sm" ? "size-4" : "size-5";
  return (
    <span className={cn("grid shrink-0 place-items-center", box)} style={{ background: t.soft, color: t.color }}>
      <Icon className={glyph} aria-hidden="true" />
    </span>
  );
}

/** Número em destaque. Sem degradê; a cor fica só no ícone. */
export function StatCard({ label, value, icon, tone = "blue", hint, trend }: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  tone?: UiToneName;
  hint?: string;
  trend?: { value: string; up: boolean };
}) {
  return (
    <div className={cn(uiCard, "flex min-w-0 items-center gap-3 px-4 py-3")}>
      {icon ? <IconTile icon={icon} tone={tone} size="sm" /> : null}
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-500">{label}</p>
        <p className="truncate text-lg font-semibold leading-tight tabular-nums text-slate-900">{value}</p>
        {trend || hint ? (
          <p className="flex items-center gap-1 truncate text-xs text-slate-500">
            {trend ? (
              <span className={cn("inline-flex items-center gap-0.5 font-semibold", trend.up ? "text-emerald-700" : "text-red-600")}>
                {trend.up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                {trend.value}
              </span>
            ) : null}
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Tela/área sem dados ou sem conexão: um ícone, uma frase, um botão. */
export function EmptyState({ icon, tone = "blue", title, description, action, children }: {
  icon: LucideIcon;
  tone?: UiToneName;
  title: string;
  description?: string;
  action?: { label: string; href?: string; onClick?: () => void; icon?: LucideIcon };
  children?: ReactNode;
}) {
  const ActionIcon = action?.icon;
  return (
    <div className={cn(uiCard, "flex flex-col items-center px-6 py-12 text-center")}>
      <IconTile icon={icon} tone={tone} size="lg" />
      <h2 className="mt-4 text-lg font-semibold text-slate-900">{title}</h2>
      {description ? <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">{description}</p> : null}
      {action ? (
        action.href ? (
          <Link href={action.href} className={cn(uiPrimaryButton, "mt-5")}>
            {ActionIcon ? <ActionIcon className="size-4" /> : null}
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={cn(uiPrimaryButton, "mt-5")}>
            {ActionIcon ? <ActionIcon className="size-4" /> : null}
            {action.label}
          </button>
        )
      ) : null}
      {children}
    </div>
  );
}

/** Chave liga/desliga acessível, no azul da marca. */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-blue-600" : "bg-slate-300",
      )}
    >
      <span className={cn("inline-block size-5 rounded-full bg-white shadow transition", checked ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  );
}

/** Uma opção configurável: ícone, título, uma linha, chave. Ao ligar, mostra os campos (children). */
export function SettingCard({ icon, tone = "blue", title, description, checked, onChange, disabled, badge, children }: {
  icon?: LucideIcon;
  tone?: UiToneName;
  title: string;
  description?: string;
  checked?: boolean;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
  badge?: ReactNode;
  children?: ReactNode;
}) {
  const hasSwitch = typeof checked === "boolean" && onChange;
  return (
    <div className={cn(uiCard, "p-4")}>
      <div className="flex items-start gap-3">
        {icon ? <IconTile icon={icon} tone={tone} /> : null}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">{title}{badge}</p>
          {description ? <p className="mt-0.5 text-sm leading-5 text-slate-500">{description}</p> : null}
        </div>
        {hasSwitch ? <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} /> : null}
      </div>
      {children && (!hasSwitch || checked) ? <div className="mt-4 border-t border-slate-100 pt-4">{children}</div> : null}
    </div>
  );
}

/** Primeiros passos numerados, no lugar de dezenas de números zerados. */
export function FirstSteps({ title = "Primeiros passos", steps }: {
  title?: string;
  steps: Array<{ title: string; description?: string; done?: boolean; action?: { label: string; href?: string; onClick?: () => void } }>;
}) {
  const next = steps.findIndex((step) => !step.done);
  return (
    <div className={cn(uiCard, "p-5")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <span className="text-sm font-medium text-slate-500">{steps.filter((s) => s.done).length} de {steps.length}</span>
      </div>
      <ol className="mt-4 space-y-3">
        {steps.map((step, index) => {
          const current = index === next;
          return (
            <li key={step.title} className={cn("flex items-start gap-3 rounded-xl border p-3", current ? "border-blue-200 bg-blue-50/50" : "border-slate-100")}>
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold", step.done ? "bg-emerald-600 text-white" : current ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-500")}>
                {step.done ? <Check className="size-4" /> : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-semibold", step.done ? "text-slate-500 line-through" : "text-slate-900")}>{step.title}</p>
                {step.description ? <p className="mt-0.5 text-sm text-slate-500">{step.description}</p> : null}
              </div>
              {step.action && current ? (
                step.action.href
                  ? <Link href={step.action.href} className={uiPrimaryButton}>{step.action.label}</Link>
                  : <button type="button" onClick={step.action.onClick} className={uiPrimaryButton}>{step.action.label}</button>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const chipStyles = {
  ok: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  warn: "bg-amber-50 text-amber-800 ring-amber-600/20",
  error: "bg-red-50 text-red-700 ring-red-600/15",
  idle: "bg-slate-100 text-slate-600 ring-slate-500/10",
  info: "bg-blue-50 text-blue-700 ring-blue-600/15",
} as const;

/** Um selo de situação por item. */
export function StatusChip({ tone, children }: { tone: keyof typeof chipStyles; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", chipStyles[tone])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  );
}

/** Título de seção dentro de uma tela. */
export function SectionTitle({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-slate-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
