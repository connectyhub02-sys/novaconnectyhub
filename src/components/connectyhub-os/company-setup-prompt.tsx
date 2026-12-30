"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ListChecks, Loader2 } from "lucide-react";
import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { tourStops, type TourStop } from "@/lib/company-profile/journey";
import type { Answers } from "@/lib/company-profile/questions";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { PanelTour } from "./panel-tour";
import { uiPrimaryButton, uiSecondaryButton } from "./ui-kit";

type Summary = {
  companyId: string; companyName: string; canEdit: boolean; activity: AgentActivityId | null; agents: unknown[];
  profile: { answers?: Answers; finishedAt: string | null; dismissedAt: string | null; tour: string } | null;
};
type Tour = { companyId: string; index: number; stops: TourStop[] };
const key = "ch-orientacao";
const readTour = (): Tour | null => { try { return JSON.parse(sessionStorage.getItem(key) ?? "null") as Tour | null; } catch { return null; } };
const keepTour = (tour: Tour | null) => { try { if (tour) sessionStorage.setItem(key, JSON.stringify(tour)); else sessionStorage.removeItem(key); } catch { /* The tour just does not survive a reload. */ } };

/** Invites a company to say how it works, once, and runs the guided tour. */
export function CompanySetupPrompt() {
  const pathname = usePathname(), router = useRouter();
  const [data, setData] = useState<Summary | null>(null);
  const [tour, setTour] = useState<Tour | null>(null);
  const [busy, setBusy] = useState(false);
  const wizard = pathname === "/dashboard/comecar";
  /** Nothing loaded yet, or the answers may have changed since. */
  const stale = useRef(true);

  // The shell stays open between pages, so what it knows grows old while the questions are answered.
  useEffect(() => {
    let alive = true;
    const later = (work: () => void) => queueMicrotask(() => { if (alive) work(); });
    if (pathname === "/dashboard/comecar") { stale.current = true; later(() => { setData(null); setTour(null); keepTour(null); }); return () => { alive = false; }; }
    const wanted = new URLSearchParams(window.location.search).get("orientacao") === "1", running = readTour();
    // The balloon follows the page at once; the company is confirmed right after.
    if (running && !wanted) later(() => setTour(running));
    if (!stale.current && !wanted) return () => { alive = false; };
    fetch(`/api/dashboard/company-profile${wanted ? "" : "?summary=1"}`, { cache: "no-store" }).then(response => response.ok ? response.json() : null).then((next: Summary | null) => {
      if (!alive || !next) return;
      stale.current = false;
      setData(next);
      if (wanted) {
        const started = { companyId: next.companyId, index: 0, stops: tourStops(next.activity, next.profile?.answers ?? {}) };
        keepTour(started); setTour(started);
        window.history.replaceState(null, "", window.location.pathname);
      } else if (running && running.companyId !== next.companyId) { keepTour(null); setTour(null); }
    }).catch(() => {});
    return () => { alive = false; };
  }, [pathname]);

  const send = useCallback((body: Record<string, unknown>) => fetch("/api/dashboard/company-profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, companyId: data?.companyId }) }), [data?.companyId]);
  const closeTour = useCallback((done: boolean) => { keepTour(null); setTour(null); if (data?.canEdit) void send({ action: "tour", state: done ? "done" : "skipped" }).catch(() => {}); }, [data?.canEdit, send]);
  if (tour) return <PanelTour stops={tour.stops} index={tour.index} onClose={closeTour} onMove={index => { const next = { ...tour, index }; keepTour(next); setTour(next); }} />;
  if (!data?.canEdit || wizard || data.profile?.finishedAt) return null;

  const known = data.agents.length > 0, open = `/dashboard/comecar${known ? "?revisar=1" : ""}`;
  // A company that already works here is never stopped by a window; it finds the invitation at the start page.
  if (known || data.profile?.dismissedAt || data.profile) return pathname !== "/dashboard" ? null
    : <Link href={open} className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-blue-200 bg-white p-3 text-sm text-slate-800 shadow-lg max-lg:bottom-24">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><ListChecks className="size-5" /></span><span className="min-w-0 flex-1"><b className="block">{known ? "Revisar como atendo" : "Continuar a configuração"}</b><span className="text-slate-500">Perguntas rápidas para o agente atender do seu jeito.</span></span><ArrowRight className="size-4 shrink-0 text-slate-400" /></Link>;
  async function later() {
    setBusy(true);
    const response = await send({ action: "dismiss" }).catch(() => null);
    setBusy(false);
    if (response?.ok) setData(now => now && { ...now, profile: { finishedAt: null, dismissedAt: new Date().toISOString(), tour: "waiting" } });
  }
  return <DialogFrame onClose={() => void later()} aria-labelledby="setup-title" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4">
    <div className="w-full max-w-md rounded-2xl bg-white p-6 text-slate-900 shadow-xl">
      <span className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><ListChecks className="size-5" aria-hidden="true" /></span>
      <h2 id="setup-title" className="text-lg font-semibold">Como a {data.companyName} atende?</h2>
      <p className="mt-1.5 text-sm leading-6 text-slate-600">Responda a perguntas rápidas. Com elas, preparamos o agente, a agenda e o painel para a sua empresa.</p>
      <div className="mt-5 flex flex-wrap gap-2"><button type="button" className={uiPrimaryButton} onClick={() => router.push(open)}>Começar<ArrowRight className="size-4" /></button>
        <button type="button" disabled={busy} className={uiSecondaryButton} onClick={() => void later()}>{busy ? <Loader2 className="size-4 animate-spin" /> : null}Configurar depois</button></div>
    </div>
  </DialogFrame>;
}
