"use client";
import { useEffect, useState } from "react";
import { Activity, Loader2, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import type { AccountCapacity } from "@/lib/meta/account-capacity-policy";
import { missingKeys, numberQuality, pixelScore, sendingState, type PixelEventQuality, type QualityTone } from "@/lib/meta/number-quality";

const tones: Record<QualityTone, { pill: string; bar: string }> = {
  good: { pill: "border-emerald-200 bg-emerald-50 text-emerald-800", bar: "bg-emerald-500" }, warn: { pill: "border-amber-200 bg-amber-50 text-amber-900", bar: "bg-amber-500" },
  bad: { pill: "border-rose-200 bg-rose-50 text-rose-800", bar: "bg-rose-500" }, none: { pill: "border-slate-200 bg-slate-50 text-slate-600", bar: "bg-slate-300" },
};
const icons = { good: ShieldCheck, warn: ShieldAlert, bad: ShieldAlert, none: ShieldQuestion };

export function QualityPill({ rating }: { rating: unknown }) {
  const q = numberQuality(rating), Icon = icons[q.tone];
  return <span title={q.hint} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${tones[q.tone].pill}`}><Icon size={12} aria-hidden="true"/>Qualidade: {q.label}</span>;
}

/** Quality, sending condition and limit of every connected number, read from Meta (shared 10 minute cache). */
export function useNumberQuality(url: string, enabled: boolean) {
  const [state, setState] = useState<{ accounts: AccountCapacity[]; error: string; loaded: boolean }>({ accounts: [], error: "", loaded: false });
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    fetch(url, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); setState({ accounts: d.accounts ?? [], error: "", loaded: true }); })
      .catch(() => { if (!abort.signal.aborted) setState({ accounts: [], error: "Não foi possível consultar a qualidade na Meta agora.", loaded: true }); });
    return () => abort.abort();
  }, [url, enabled]);
  return state;
}

export function NumberQualityCards({ accounts, error, loaded, onDetails }: { accounts: AccountCapacity[]; error: string; loaded: boolean; onDetails: (phone: string) => void }) {
  return <section aria-label="Qualidade dos números na Meta" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <div><h3 className="text-sm font-semibold text-slate-900">Qualidade dos seus números</h3><p className="text-xs text-slate-500">Nota que a Meta dá conforme as pessoas recebem, bloqueiam ou denunciam as suas mensagens.</p></div>
    {!loaded ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>Consultando a Meta…</p> : error ? <p role="alert" className="text-sm text-amber-800">{error}</p> : null}
    <div className="grid gap-3 lg:grid-cols-2">{accounts.flatMap(a => a.numbers.map(n => { const q = numberQuality(n.quality), s = sendingState(n.state), Icon = icons[q.tone];
      return <article key={n.id} className="rounded-xl border border-slate-200 p-3">
        <p className="truncate text-xs font-medium text-slate-600">{n.label}</p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
          <div className={`rounded-lg border p-2 ${tones[q.tone].pill}`}><p className="flex items-center gap-1 opacity-80"><Icon size={13}/>Qualidade</p><strong className="text-sm">{q.label}</strong></div>
          <div className={`rounded-lg border p-2 ${tones[s.tone].pill}`}><p className="opacity-80">Envio</p><strong className="text-sm">{s.label}</strong></div>
          <div className="rounded-lg border border-slate-200 p-2 text-slate-700"><p className="text-slate-500">Limite em 24 h</p><strong className="text-sm">{a.limit !== null ? a.limit.toLocaleString("pt-BR") : a.unlimited ? "Ilimitado" : "Não informado"}</strong></div>
        </div>
        <p className="mt-2 text-xs text-slate-600">{q.hint}</p>
        {[...a.issues.map(i => i.message), ...(n.notices ?? [])].filter((m, i, all) => all.indexOf(m) === i).map(m => <p key={m} className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-950">{m}</p>)}
        <button type="button" onClick={() => onDetails(n.id)} className="mt-2 text-xs font-medium text-blue-700 underline underline-offset-2">Ver detalhes do número</button>
      </article>; }))}</div>
  </section>;
}

/* ---------- Pixel ---------- */
const eventNames: Record<string, string> = { PageView: "Visualização de página", ViewContent: "Visualização de produto", AddToCart: "Adicionar ao carrinho", InitiateCheckout: "Início do pagamento", Purchase: "Compra", Lead: "Lead", CompleteRegistration: "Cadastro", Contact: "Contato", Schedule: "Agendamento" };
export function MetaPixelQuality({ companyId }: { companyId?: string }) {
  const url = `/api/dashboard/meta-pixel?${new URLSearchParams({ ...(companyId ? { companyId } : {}), view: "quality" })}`;
  const [data, setData] = useState<{ url: string; pixelId: string | null; events: PixelEventQuality[]; unavailable?: string } | null>(null), [picked, setPicked] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); setData({ url, ...d }); })
      .catch(() => { if (!abort.signal.aborted) setData({ url, pixelId: null, events: [], unavailable: "Não foi possível consultar a nota agora." }); });
    return () => abort.abort();
  }, [url]);
  const ready = data?.url === url ? data : null, event = ready?.events.find(e => e.event === picked) ?? ready?.events[0], tone = event ? pixelScore(event.score) : null, missing = event ? missingKeys(event) : [];
  return <section aria-label="Nota de qualidade do Pixel" className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <div><h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><Activity size={15} className="text-blue-600"/>Nota de qualidade do Pixel</h3>
      <p className="text-xs text-slate-500">De 0 a 10: o quanto a Meta consegue reconhecer quem visitou e comprou. Nota maior ajuda os anúncios a achar mais clientes parecidos.</p></div>
    {!ready ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>Consultando a Meta…</p>
      : ready.unavailable ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{ready.unavailable}</p>
      : !ready.pixelId ? <p className="text-sm text-slate-500">Escolha o Pixel acima para ver a nota.</p>
      : !event || !tone ? <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Sem nota ainda. A Meta calcula depois de receber visitas e compras reais da loja, com o modo de teste desligado.</p>
      : <>
        <div className="flex flex-wrap gap-1.5">{ready.events.map(e => { const s = pixelScore(e.score), on = e.event === event.event;
          return <button key={e.event} type="button" aria-pressed={on} onClick={() => setPicked(e.event)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${on ? "border-blue-300 bg-blue-50 font-semibold text-blue-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}><span className={`size-2 rounded-full ${tones[s.tone].bar}`}/>{eventNames[e.event] ?? e.event} <b>{e.score?.toLocaleString("pt-BR") ?? "—"}</b></button>; })}</div>
        <div className="flex flex-wrap items-center gap-4"><div className={`rounded-xl border px-4 py-2 text-center ${tones[tone.tone].pill}`}><strong className="block text-2xl">{event.score?.toLocaleString("pt-BR") ?? "—"}<span className="text-sm font-normal"> / 10</span></strong><span className="text-xs">{tone.label}</span></div>
          <div className="min-w-0 flex-1 space-y-1 text-xs text-slate-600">
            {missing.length > 0 && <p><b className="text-slate-800">Para melhorar:</b> falta receber com mais frequência {missing.join(", ")}.</p>}
            {event.serverCoverage !== null && <p>Eventos confirmados também pelo servidor: <b>{event.serverCoverage}%</b>{event.serverGoal !== null ? ` (a Meta recomenda ${event.serverGoal}%)` : ""}.</p>}
            {event.realTime !== null && <p>Envio: {event.realTime ? "em tempo real." : "com atraso."}</p>}</div></div>
        {event.keys.length > 0 && <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">{event.keys.map(k => <li key={k.id} className="text-xs"><span className="flex justify-between text-slate-600"><span>{k.label}</span><b className="tabular-nums text-slate-800">{k.coverage === null ? "—" : `${k.coverage}%`}</b></span>
          <span className="mt-0.5 block h-1.5 rounded-full bg-slate-100"><span className="block h-1.5 rounded-full bg-blue-500" style={{ width: `${k.coverage ?? 0}%` }}/></span></li>)}</ul>}
        {event.issues.length > 0 && <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950"><b>Avisos da Meta (texto original em inglês)</b>{event.issues.map(i => <p key={i.name} className="mt-0.5">{i.name}{i.percent !== null ? ` · ${i.percent}% dos eventos` : ""}</p>)}</div>}
        <p className="text-[11px] text-slate-500">A nota vem da Meta. Ótima a partir de 8, boa a partir de 6 e regular a partir de 4 são faixas do painel.</p>
      </>}
  </section>;
}
