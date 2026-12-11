"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Activity, Clock3, CheckCircle2, LoaderCircle, X } from "lucide-react";
import {campaignCountdown} from "@/lib/meta/campaign-countdown";
import {campaignPollLabel} from "@/lib/meta/campaign-polling";
import type { Campaign } from "./meta-whatsapp-types";

/** Native modal: focus stays inside, the page is inert, Escape restores focus. */
export function CampaignDialog({ title, children, footer, busy = false, onClose, size = "lg" }: {
  title: string; children: ReactNode; footer?: ReactNode; busy?: boolean; onClose: () => void; size?: "sm" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => { dialog.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return <dialog ref={ref} aria-label={title} aria-busy={busy}
    onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
    onKeyDown={e => {
      if (e.key !== "Tab") return;
      const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]')).filter(el => el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (!first) { e.preventDefault(); return; }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }}
    className={`fixed inset-0 m-auto max-h-[94dvh] w-[calc(100%-1rem)] ${size === "sm" ? "max-w-xl" : "max-w-4xl"} overflow-hidden rounded-2xl border border-blue-100 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50`}>
    <div className="flex max-h-[94dvh] flex-col">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-6">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" aria-label="Fechar janela" disabled={busy} onClick={onClose}
          className="rounded-xl p-3 text-slate-500 hover:bg-slate-100 disabled:opacity-40"><X size={20}/></button>
      </header>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
      {footer && <footer className="shrink-0 border-t border-blue-100 bg-blue-50/40 p-4 sm:px-6">{footer}</footer>}
    </div>
  </dialog>;
}

function CampaignClock({campaign,now,compact=false}:{campaign:Campaign;now:number;compact?:boolean}){
  const clock=campaignCountdown(campaign,now);
  if(!clock)return null;
  return <div className={`rounded-xl border border-blue-100 bg-blue-50/70 text-blue-900 ${compact?'p-2.5':'p-4'}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 text-xs font-medium"><Clock3 size={16} className="shrink-0"/>{clock.label}</span>
    {clock.time&&<span role="timer" aria-label={clock.label} className={`${compact?'text-lg':'text-3xl'} font-bold tabular-nums`}>{clock.time}</span>}</div>
    {!compact&&<p className="mt-2 text-xs leading-relaxed">{clock.retry?'O servidor verifica a retomada automaticamente. Se a Meta ainda limitar, uma nova espera será exibida.':'O envio começa a partir desse horário, conforme a fila e a capacidade liberada pela Meta. A liberação estimada não representa a volta do limite inteiro.'} Você pode fechar o painel.</p>}
  </div>;
}

export function CampaignLiveProgress({ campaign: c, updatedAt, pollDelay = null, error, now, compact = false }: {
  campaign: Campaign; pollDelay?:number|null; now:number; updatedAt?: number; error?: string; compact?: boolean;
}) {
  const count = (status: string) => c.counts[status] ?? 0;
  const accepted = count("sent") + count("delivered") + count("read");
  const processed = accepted + count("failed") + count("skipped") + count("uncertain") + count("cancelled");
  const percent = c.total ? Math.min(100, Math.round(processed / c.total * 100)) : 0;
  const scheduled = new Date(c.scheduled_at).getTime() > now;
  const queued=c.status==="running"&&!!c.queue_entered_at&&!c.queue_started_at;
  const active = c.status === "running" && !scheduled&&!queued;
  const automatic=c.status === "paused" && c.auto_resume;
  const status = c.status === "completed" ? "Processamento concluído" : c.status === "cancelled" ? "Campanha cancelada" : automatic ? "Aguardando retomada automática" : c.status === "paused" ? "Campanha pausada" : c.status === "draft" ? "Aguardando sua confirmação" : scheduled ? "Campanha programada" : queued ? "Na fila da conta" : processed || count("processing") ? "Envios em andamento" : "Aguardando o início dos envios";
  if(compact)return <div className="space-y-2">
    <CampaignClock campaign={c} now={now} compact/>
    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500"><span>{processed} de {c.total} processados</span><span>{percent}%</span></div>
    <div role="progressbar" aria-label="Destinatários processados" aria-valuenow={processed} aria-valuemin={0} aria-valuemax={c.total} className="h-1.5 overflow-hidden rounded-full bg-blue-100"><div className="h-full rounded-full bg-blue-600" style={{width:`${percent}%`}}/></div>
    {c.status==='paused'&&<p className="line-clamp-2 text-xs text-amber-800">{c.pause_reason||"Campanha pausada. Abra o acompanhamento para conferir."}</p>}
  </div>;
  return <div className="space-y-3">
    <CampaignClock campaign={c} now={now}/>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="flex items-center gap-2 font-semibold text-blue-800">
        {active && !error ? <LoaderCircle size={17} className="motion-safe:animate-spin"/> : c.status === "completed" ? <CheckCircle2 size={17}/> : <Activity size={17}/>}{status}
      </p>
      <span className="text-xs text-slate-500">{processed} de {c.total} processados</span>
    </div>
    <div role="progressbar" aria-label="Destinatários processados" aria-valuenow={processed} aria-valuemin={0} aria-valuemax={c.total}
      className="h-2 overflow-hidden rounded-full bg-blue-100">
      <div className="h-full rounded-full bg-blue-600 motion-safe:transition-[width] motion-safe:duration-500" style={{width:`${percent}%`}}/>
    </div>
    {c.status === "paused" && <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="font-semibold">Motivo da pausa{c.pause_code === "80008" ? " · Limite temporário da Meta" : ""}</p>
      <p className="mt-1">{c.pause_reason || "O motivo desta pausa antiga não foi registrado. Confira os resultados antes de retomar."}</p>
      {!automatic && c.retry_after && now < Date.parse(c.retry_after) && <p className="mt-2">Tente novamente a partir de {new Date(c.retry_after).toLocaleString("pt-BR")}. A liberação depende da Meta.</p>}
      <p className="mt-2 text-xs">Ao retomar, somente os contatos pendentes serão processados. Envios já registrados não serão repetidos.</p>
    </div>}
    {!compact && <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite" aria-atomic="true">
        {[["Aguardando envio",count("pending")],["Em processamento",count("processing")],["Aceitas pela Meta",accepted],["Entregues",count("delivered")+count("read")],["Lidas",count("read")],["Falhas",count("failed")],["Não enviadas",count("skipped")+count("cancelled")],["Sem confirmação",count("uncertain")]].map(([label,value]) =>
          <div key={label} className="min-w-0 rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p></div>)}
      </div>
      <p className="text-xs leading-relaxed text-slate-500">Aceita pela Meta ainda não significa entregue. Entregas e leituras são atualizadas quando a Meta informa. Os números podem avançar em grupos entre as atualizações.</p>
      {count("uncertain") > 0 && <p className="text-xs text-amber-800">Há envios sem confirmação conclusiva. Eles não serão repetidos automaticamente.</p>}
      {queued&&<p className="text-xs text-blue-700">Na fila da conta. Aguarda a campanha anterior, o horário e a capacidade disponível.</p>}
    {active && !processed && <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">O início foi autorizado. A fila está aguardando processamento; os contadores avançam conforme o sistema recebe as confirmações.</p>}
      {scheduled && c.status === "running" && <p className="text-sm text-blue-800">Início previsto: {new Date(c.scheduled_at).toLocaleString("pt-BR")}. Nenhum envio começa antes desse horário.</p>}
    </>}
    <p role={error ? "alert" : undefined} className={`text-xs ${error ? "text-amber-800" : "text-slate-500"}`}>
      {error ? "Não foi possível atualizar agora. Exibindo os últimos dados recebidos; tentando novamente automaticamente." : updatedAt ? `Atualizado às ${new Date(updatedAt).toLocaleTimeString("pt-BR")}. ${campaignPollLabel(pollDelay)}` : "Aguardando atualização dos dados do sistema."}
    </p>
  </div>;
}
