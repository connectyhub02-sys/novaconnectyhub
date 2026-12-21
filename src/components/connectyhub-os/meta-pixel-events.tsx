"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

type PixelEvent = { event: string; count: number; last: string | null; days: Record<string, number> };
type Conversion = { id: string; name: string; type: string; url: string; lastFired: string | null; unavailable: boolean; value: number };
const eventNames: Record<string, string> = { PageView: "Visualização de página", ViewContent: "Visualização de produto", AddToCart: "Adicionar ao carrinho", InitiateCheckout: "Início do pagamento", Purchase: "Compra", Lead: "Lead", CompleteRegistration: "Cadastro", Contact: "Contato", Search: "Pesquisa", AddPaymentInfo: "Dados de pagamento", Schedule: "Agendamento" };
const types: Record<string, string> = { PURCHASE: "Compra", LEAD: "Lead", COMPLETE_REGISTRATION: "Cadastro", ADD_TO_CART: "Adicionar ao carrinho", INITIATED_CHECKOUT: "Início de finalização", CONTACT: "Contato", SCHEDULE: "Agendamento", CONTENT_VIEW: "Visualização de conteúdo", OTHER: "Outro" };
const ago = (iso: string | null, now: number) => { if (!iso || !now) return "—"; const h = Math.round((now - Date.parse(iso)) / 3600000); return h < 1 ? "na última hora" : h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} dia(s)`; };

/** Events Manager inside the panel: events the Pixel received in 7 days and the account's custom conversions. */
export function MetaPixelEvents({ companyId }: { companyId?: string }) {
  const endpoint = `/api/dashboard/meta-pixel${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const join = endpoint.includes("?") ? "&" : "?";
  const [tab, setTab] = useState<"events" | "conversions">("events");
  const [events, setEvents] = useState<{ pixelId: string | null; events: PixelEvent[]; unavailable?: boolean } | null>(null);
  const [conversions, setConversions] = useState<Conversion[] | null>(null), [revision, setRevision] = useState(0), [now, setNow] = useState(0);
  const [form, setForm] = useState({ name: "", url: "", type: "PURCHASE", value: "" }), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    const url = `${endpoint}${join}view=${tab}`;
    fetch(url, { cache: "no-store", signal: abort.signal }).then(r => r.json()).then(d => { setNow(Date.now()); if (tab === "events") setEvents(d); else setConversions(Array.isArray(d.conversions) ? d.conversions : []); })
      .catch(() => { if (!abort.signal.aborted) { if (tab === "events") setEvents({ pixelId: null, events: [], unavailable: true }); else setConversions([]); } });
    return () => abort.abort();
  }, [endpoint, join, tab, revision]);
  async function create() {
    setBusy(true); setMessage("");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "conversion_create", ...form }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível criar.");
      setMessage("Conversão criada. Ela começa a contar quando alguém abrir a página."); setForm({ name: "", url: "", type: "PURCHASE", value: "" }); setRevision(n => n + 1);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível criar."); } finally { setBusy(false); }
  }
  const days = now ? Array.from({ length: 7 }, (_, i) => new Date(now - (6 - i) * 86400000).toISOString().slice(0, 10)) : [];
  return <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
    <div role="tablist" aria-label="Eventos do Pixel" className="mb-3 flex border-b border-slate-200">
      {([["events", "Eventos recebidos"], ["conversions", "Conversões personalizadas"]] as const).map(([id, label]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-600"}`}>{label}</button>)}
    </div>
    {tab === "events" && (!events ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>Lendo os eventos…</p>
      : !events.pixelId ? <p className="text-sm text-slate-500">{events.unavailable ? "A Meta não liberou os eventos agora. Tente de novo em instantes." : "Escolha o Pixel acima para ver os eventos."}</p>
      : !events.events.length ? <p className="text-sm text-slate-500">Nenhum evento nos últimos 7 dias. Abra a loja para conferir se a medição está ativa.</p>
      : <table className="w-full text-left text-xs"><thead className="text-slate-500"><tr><th className="py-1.5 font-semibold">Evento</th><th className="py-1.5 text-right font-semibold">7 dias</th><th className="py-1.5 pl-3 font-semibold">Por dia</th><th className="py-1.5 text-right font-semibold">Último</th></tr></thead>
        <tbody>{events.events.map(e => { const max = Math.max(1, ...days.map(d => e.days[d] ?? 0));
          return <tr key={e.event} className="border-t border-slate-100"><td className="py-2"><b className="text-slate-800">{eventNames[e.event] ?? e.event}</b>{eventNames[e.event] && <span className="block text-[10px] text-slate-400">{e.event}</span>}</td>
            <td className="py-2 text-right tabular-nums">{e.count.toLocaleString("pt-BR")}</td>
            <td className="py-2 pl-3"><span className="flex h-6 items-end gap-0.5" aria-label={days.map(d => `${d.slice(8)}/${d.slice(5, 7)}: ${e.days[d] ?? 0}`).join(", ")}>{days.map(d => <span key={d} title={`${d.slice(8)}/${d.slice(5, 7)}: ${e.days[d] ?? 0}`} className="w-2 rounded-t-sm bg-blue-500" style={{ height: `${Math.max(2, (e.days[d] ?? 0) / max * 24)}px`, opacity: e.days[d] ? 1 : 0.25 }}/>)}</span></td>
            <td className="py-2 text-right text-slate-600">{ago(e.last, now)}</td></tr>; })}</tbody></table>)}
    {tab === "conversions" && <div className="space-y-3">
      <p className="text-xs text-slate-500">Conte como resultado quem chega a uma página da loja, por exemplo a de pedido confirmado. Depois, escolha essa conversão como meta da campanha na Meta. Até 100 por conta; não dá para apagar pelo painel.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-slate-600">Nome<input value={form.name} maxLength={100} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Pedido confirmado" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label>
        <label className="text-xs text-slate-600">Endereço contém<input value={form.url} maxLength={200} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="/pedido/confirmado" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label>
        <label className="text-xs text-slate-600">Tipo<select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-xs text-slate-600">Valor de cada conversão (opcional, R$)<input type="number" min={0} step="0.01" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/></label>
      </div>
      <button type="button" disabled={busy || form.name.trim().length < 2 || form.url.trim().length < 2} onClick={() => void create()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy && <Loader2 size={14} className="animate-spin"/>}Criar conversão</button>
      {message && <p role="status" className="text-sm">{message}</p>}
      {!conversions ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>Carregando…</p>
        : !conversions.length ? <p className="text-sm text-slate-500">Nenhuma conversão personalizada nesta conta.</p>
        : <ul className="divide-y divide-slate-100 text-sm">{conversions.map(c => <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
          <span><b className="text-slate-800">{c.name}</b> <span className="text-xs text-slate-500">{types[c.type] ?? c.type}{c.url ? ` · endereço contém "${c.url}"` : ""}</span></span>
          <span className={`text-xs ${c.unavailable ? "text-rose-700" : "text-slate-500"}`}>{c.unavailable ? "Indisponível na Meta" : c.lastFired ? `Última ${ago(c.lastFired, now)}` : "Ainda não aconteceu"}</span></li>)}</ul>}
    </div>}
  </div>;
}
