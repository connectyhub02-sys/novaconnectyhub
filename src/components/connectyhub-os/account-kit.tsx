"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { RefreshCw, type LucideIcon } from "lucide-react";
import { iconTones, type IconTone } from "@/lib/ui/icon-tones";
import { cn } from "@/lib/utils";
import type { AccountApiResponse, AccountData } from "./account-types";
import { InfinityLoadingPanel } from "./infinity-loader";

/** Shared look of Minha conta, Plano e faturas and Saldo e consumo. */
export const accountInput = "ch-field w-full rounded-lg border bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15";

export function AccountPage({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mx-auto w-full min-w-0 max-w-6xl space-y-4 text-slate-900 sm:space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="ch-page-title">{title}</h1>
          <p className="ch-page-description">{description}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function AccountCard({ id, title, description, icon: Icon, tone = "conversa", action, children, className }: {
  id?: string; title?: string; description?: string; icon?: LucideIcon; tone?: IconTone; action?: ReactNode; children?: ReactNode; className?: string;
}) {
  return (
    <section id={id} className={cn("ch-account-card min-w-0 scroll-mt-24 p-4 sm:p-6", className)}>
      {title ? (
        <div className={cn("flex flex-wrap items-start justify-between gap-3", children ? "mb-4 sm:mb-5" : "")}>
          <div className="flex min-w-0 items-start gap-3">
            {Icon ? <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}><Icon className="size-[18px]" aria-hidden="true" /></span> : null}
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-6 text-slate-900">{title}</h2>
              {description ? <p className="text-sm leading-5 text-slate-500">{description}</p> : null}
            </div>
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** The dark card that carries the most important number of each screen. */
export function InkCard({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("ch-ink-card relative min-w-0 overflow-hidden p-5 sm:p-6", className)}>{children}</section>;
}

const chipTones = {
  good: "bg-emerald-50 text-emerald-700",
  warn: "bg-amber-50 text-amber-800",
  bad: "bg-rose-50 text-rose-700",
  info: "bg-blue-50 text-blue-700",
  plain: "bg-slate-100 text-slate-600",
};
export type ChipTone = keyof typeof chipTones;
export function Chip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  return <span className={cn("ch-chip inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", chipTones[tone])}>{children}</span>;
}

export function Meter({ value, tone = "blue", label }: { value: number; tone?: "blue" | "amber" | "rose" | "light"; label: string }) {
  const color = { blue: "#2563eb", amber: "#d97706", rose: "#e11d48", light: "#93c5fd" }[tone];
  const percent = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} className="h-1.5 overflow-hidden rounded-full" style={{ background: tone === "light" ? "rgba(255,255,255,.16)" : "#eef2f7" }}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${percent > 0 ? Math.max(percent, 1.5) : 0}%`, background: color }} />
    </div>
  );
}

export function Notice({ tone, children }: { tone: "good" | "bad" | "info" | "warn"; children: ReactNode }) {
  return <p role={tone === "bad" ? "alert" : "status"} className={cn("rounded-xl px-3.5 py-2.5 text-sm leading-6", chipTones[tone])}>{children}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">{children}</p>;
}

/** Shows the initials whenever there is no picture or the picture does not load. */
export function PersonPhoto({ url, name, className = "size-20 text-2xl" }: { url: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "CH";
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-blue-50 font-semibold text-blue-700 ring-4 ring-white shadow-md", className)}>
      {url && failed !== url
        ? <Image alt={`Foto de ${name}`} className="object-cover" fill sizes="96px" src={url} unoptimized onError={() => setFailed(url)} />
        : initials}
    </span>
  );
}

/** The account, kept fresh while the screen is open. */
export function useAccount() {
  const [account, setAccountState] = useState<AccountData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const photo = useRef<string | null | undefined>(undefined);

  const setAccount = useCallback((next: AccountData) => {
    setAccountState(next);
    setError(null);
    if (photo.current !== next.profile.avatarUrl) {
      photo.current = next.profile.avatarUrl;
      window.dispatchEvent(new CustomEvent("connectyhub:avatar-updated", { detail: { avatarUrl: next.profile.avatarUrl } }));
    }
    window.dispatchEvent(new CustomEvent("connectyhub:billing-status", { detail: next.billingAccess }));
  }, []);

  const reload = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const response = await fetch("/api/dashboard/account", { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as AccountApiResponse | null;
      if (!response.ok || !data?.account) throw new Error(data?.error ?? "Não foi possível carregar sua conta.");
      setAccount(data.account);
    } catch (problem) {
      if (!silent) setError(problem instanceof Error ? problem.message : "Não foi possível carregar sua conta.");
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, [setAccount]);

  useEffect(() => {
    const first = window.setTimeout(() => void reload(), 0);
    const quiet = () => { if (document.visibilityState === "visible") void reload(true); };
    const timer = window.setInterval(quiet, 30_000);
    window.addEventListener("focus", quiet);
    window.addEventListener("connectyhub:billing-refresh", quiet);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener("focus", quiet);
      window.removeEventListener("connectyhub:billing-refresh", quiet);
    };
  }, [reload]);

  return { account, setAccount, error, refreshing, reload };
}

export function AccountWaiting({ error, refreshing, onRetry }: { error: string | null; refreshing: boolean; onRetry: () => void }) {
  if (!error) return <InfinityLoadingPanel className="w-full" label="Carregando sua conta..." />;
  return (
    <AccountCard title="Não foi possível carregar sua conta" description={error} action={
      <button type="button" className="ch-mini" disabled={refreshing} onClick={onRetry}><RefreshCw className="size-3.5" aria-hidden="true" />Tentar novamente</button>
    } />
  );
}

export const money = (value: number) => (Number(value) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const creditsText = (value: number) => {
  const amount = Number(value) || 0;
  return amount.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(amount) >= 100 ? 0 : 2 });
};
export const dateText = (value: string | null | undefined, empty = "Não informado") => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : empty;
};
export const dateTimeText = (value: string | null | undefined) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "Não informado";
};
export const planText = (code: string | null | undefined) => {
  const known: Record<string, string> = { trial: "Teste grátis", starter: "Start", internal: "Operação interna" };
  const value = String(code ?? "").trim();
  return known[value] ?? (value.split(/[\s_-]+/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ") || "Sem plano");
};

export function currentSubscription(account: AccountData) {
  const active = ["active", "trial", "trial_active", "past_due"];
  return account.subscriptions.find((item) => active.includes(item.status)) ?? null;
}

/** One status for the whole account, in plain words. */
export function planStatus(account: AccountData): { label: string; tone: ChipTone } {
  const access = account.billingAccess, days = access.trialDaysRemaining;
  if (access.state === "trial_expired") return { label: "Teste encerrado", tone: "bad" };
  if (access.state.startsWith("trial")) return { label: typeof days === "number" ? `Teste: ${days} ${days === 1 ? "dia restante" : "dias restantes"}` : "Teste ativo", tone: "info" };
  if (access.state === "paid_expired") return { label: "Pagamento atrasado", tone: "bad" };
  if (access.state === "paid_no_credits") return { label: "Ativo, sem créditos", tone: "warn" };
  if (access.state === "paid_active") return { label: "Ativo", tone: "good" };
  return account.organization?.planCode === "internal" ? { label: "Ativo", tone: "good" } : { label: "Sem plano ativo", tone: "plain" };
}
