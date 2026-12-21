"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, Loader2, Search } from "lucide-react";
import type { TrendResult } from "@/lib/meta/trend-policy";
import { alertKindList, alertKinds, type AlertSettings } from "@/lib/meta/ads-alerts-model";
import { defaultLeadMessage, readLeadMessage, type LeadMessageSettings } from "@/lib/meta/lead-message-model";

/* Meta Ads tools: niche and competitors, automatic alerts, payment of the ad account, first WhatsApp to form leads. */

const box = "rounded-xl border border-slate-200 bg-white p-4";
const field = "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm";
const tools = (companyId?: string, extra: Record<string, string> = {}) => `/api/dashboard/meta-ads-tools?${new URLSearchParams({ ...extra, ...(companyId ? { companyId } : {}) })}`;
async function getJson<T>(url: string): Promise<T> { const r = await fetch(url, { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível carregar."); return d as T; }
async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível salvar."); return d as T;
}
const money = (n: number | null, c: string) => n === null ? "—" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: c || "BRL" }).format(n);
const people = (n: number | null) => n === null ? "—" : n >= 1e6 ? `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : n >= 1e3 ? `${Math.round(n / 1e3).toLocaleString("pt-BR")} mil` : n.toLocaleString("pt-BR");
const Problem = ({ text }: { text: string }) => text ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{text}</p> : null;
const Loading = ({ text }: { text: string }) => <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>{text}</p>;

/* ---------- Niche and competitors ---------- */
type Niche = { niche: string | null; ownNiche: string | null; interests: { id: string; name: string; min: number | null; max: number | null; path: string[] }[]; links: { label: string; url: string }[]; notice: string | null };
type Job = { id: string; status: string; brief: { niche: string; region?: string; kind?: string; platform: string }; result: TrendResult | null; created_at: string; charge_credits: number | null; error_message: string | null };
export function MetaNichePanel({ companyId }: { companyId?: string }) {
  const [data, setData] = useState<Niche | null>(null), [q, setQ] = useState(""), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]), [region, setRegion] = useState(""), [busy, setBusy] = useState(false), [aiError, setAiError] = useState(""), [selected, setSelected] = useState("");
  const trends = `/api/dashboard/meta-trends${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const load = useCallback((query: string) => {
    getJson<Niche>(tools(companyId, { view: "niche", ...(query ? { q: query } : {}) })).then(d => { setData(d); setError(""); }).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [companyId]);
  useEffect(() => { load(""); }, [load]);
  useEffect(() => { getJson<{ jobs: Job[] }>(trends).then(d => setJobs(d.jobs.filter(j => j.brief.kind === "competitors"))).catch(() => undefined); }, [trends]);
  const current = jobs.find(j => j.id === selected) ?? jobs[0];
  async function analyze() {
    if (!data?.niche) return;
    setBusy(true); setAiError(""); const id = crypto.randomUUID(); setSelected(id);
    try { const d = await post<{ jobs: Job[] }>(trends, { requestId: id, niche: data.niche, country: "Brasil", platform: "Instagram", kind: "competitors", region: region.trim() }); setJobs(d.jobs.filter(j => j.brief.kind === "competitors")); }
    catch (e) { setAiError(e instanceof Error ? e.message : "Análise indisponível."); } finally { setBusy(false); }
  }
  const max = Math.max(1, ...(data?.interests ?? []).map(i => i.max ?? 0));
  return <div className="space-y-4">
    <section className={box} aria-label="Nicho">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h3 className="text-base font-semibold text-slate-900">{data?.niche ? `Nicho: ${data.niche}` : "Nicho"}</h3>
          <p className="text-xs text-slate-500">{data?.ownNiche && data.niche === data.ownNiche ? "Carregado do ramo da sua empresa." : data?.ownNiche ? <button type="button" className="text-blue-700 underline" onClick={() => { setQ(""); setLoading(true); load(""); }}>Voltar para o meu nicho ({data.ownNiche})</button> : "Digite um nicho para pesquisar."}</p></div>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); setLoading(true); load(q.trim()); }}>
          <input value={q} onChange={e => setQ(e.target.value)} maxLength={80} placeholder="Pesquisar outro nicho" aria-label="Pesquisar outro nicho" className={`${field} w-56`}/>
          <button type="submit" disabled={q.trim().length < 2} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 text-sm text-white disabled:opacity-40"><Search size={14}/>Buscar</button>
        </form>
      </div>
      <Problem text={error}/>
      {loading && <div className="mt-3"><Loading text="Lendo o nicho…"/></div>}
      {data && <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div><h4 className="text-sm font-semibold text-slate-800">Quantas pessoas se interessam</h4>
          <p className="mb-2 text-xs text-slate-500">Público que a Meta conta como interessado em cada assunto (Facebook e Instagram, no mundo). Mostra o tamanho do mercado, não vendas.</p>
          {data.notice && <p className="text-sm text-amber-800">{data.notice}</p>}
          {!data.notice && !data.interests.length && <p className="text-sm text-slate-500">A Meta não tem interesses com esse nome. Tente uma palavra mais comum.</p>}
          <ul className="space-y-1.5">{data.interests.slice(0, 8).map(i => <li key={i.id} className="text-sm">
            <div className="flex justify-between gap-2"><span className="truncate text-slate-800" title={i.path.join(" › ")}>{i.name}</span><span className="shrink-0 tabular-nums text-slate-600">{people(i.min)} a {people(i.max)}</span></div>
            <div className="mt-0.5 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${Math.max(2, ((i.max ?? 0) / max) * 100)}%` }}/></div></li>)}</ul>
        </div>
        <div><h4 className="text-sm font-semibold text-slate-800">O que os concorrentes estão anunciando</h4>
          <p className="mb-2 text-xs text-slate-500">Abre a Biblioteca de Anúncios oficial da Meta já filtrada no Brasil, com os anúncios ativos agora. A Meta não libera esses anúncios para outros sistemas, então eles abrem lá.</p>
          <ul className="space-y-1.5">{data.links.map(l => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline"><ExternalLink size={13}/>{l.label}</a></li>)}</ul>
          <p className="mt-3 text-xs text-slate-500">Dica: na Biblioteca, os anúncios que rodam há mais tempo costumam ser os que dão resultado. Repare na oferta, na chamada e no formato.</p>
        </div>
      </div>}
    </section>
    <section className={box} aria-label="Pré-análise dos concorrentes">
      <h3 className="text-base font-semibold text-slate-900">Pré-análise dos concorrentes com IA</h3>
      <p className="text-xs text-slate-500">A IA pesquisa na internet quem atua no nicho{data?.niche ? ` "${data.niche}"` : ""}, como se comunicam e como você pode se diferenciar, com as fontes. Usa créditos de IA (o valor aparece abaixo depois da pesquisa). Não publica nada.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-xs text-slate-700">Cidade ou região (opcional)<input value={region} onChange={e => setRegion(e.target.value)} maxLength={120} placeholder="Ex.: Campinas, SP" className={`${field} mt-1 w-64`}/></label>
        <button type="button" disabled={busy || !data?.niche || jobs.some(j => !["completed", "failed"].includes(j.status))} onClick={() => void analyze()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-40">{busy && <Loader2 size={14} className="animate-spin"/>}{busy ? "Pesquisando…" : "Analisar concorrentes"}</button>
      </div>
      <div className="mt-2"><Problem text={aiError}/></div>
      {jobs.length > 1 && <select aria-label="Análises anteriores" className={`${field} mt-3`} value={current?.id ?? ""} onChange={e => setSelected(e.target.value)}>{jobs.map(j => <option key={j.id} value={j.id}>{new Date(j.created_at).toLocaleString("pt-BR")} · {j.brief.niche}{j.brief.region ? ` · ${j.brief.region}` : ""}</option>)}</select>}
      {current && <div className="mt-3 space-y-2">
        <p className="text-xs text-slate-500">{current.brief.niche}{current.brief.region ? ` · ${current.brief.region}` : ""} · {new Date(current.created_at).toLocaleString("pt-BR")} · {current.charge_credits === null ? "consumo em processamento" : `${current.charge_credits} créditos`}</p>
        {current.error_message && <p className="text-sm text-amber-800">{current.error_message}</p>}
        {!current.result && !current.error_message && <p className="text-sm text-slate-600">Análise em andamento. Volte em instantes; não precisa repetir.</p>}
        {current.result && <>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{current.result.text.replace(/^#{1,6}\s+/gm, "").replace(/\*\*/g, "").replace(/^---\s*$/gm, "")}</p>
          <ol className="list-decimal space-y-1 pl-5 text-xs">{current.result.sources.map((s, i) => <li key={i}><a className="text-blue-700 underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ol>
          {current.result.attribution && <iframe title="Sugestões de pesquisa do Google" className="h-32 w-full border-0" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={current.result.attribution}/>}
        </>}
      </div>}
    </section>
  </div>;
}

/* ---------- Automatic alerts ---------- */
type AlertRow = { id: string; kind: keyof typeof alertKinds; severity: string; title: string; message: string; created_at: string; read_at: string | null; resolved_at: string | null };
export function MetaAlertsPanel({ companyId }: { companyId?: string }) {
  const [alerts, setAlerts] = useState<AlertRow[] | null>(null), [settings, setSettings] = useState<AlertSettings | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { getJson<{ alerts: AlertRow[]; settings: AlertSettings }>(tools(companyId, { view: "alerts" })).then(d => { setAlerts(d.alerts); setSettings(d.settings); }).catch(e => setError(e.message)); }, [companyId]);
  async function save(next: AlertSettings) {
    setBusy(true); setNotice("");
    try { const d = await post<{ settings: AlertSettings }>(tools(companyId), { action: "alerts_save", settings: next }); setSettings(d.settings); setNotice("Avisos salvos."); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  async function readAll() { await post(tools(companyId), { action: "alerts_read" }).catch(() => undefined); setAlerts(a => a?.map(x => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })) ?? null); }
  const unread = alerts?.filter(a => !a.read_at).length ?? 0;
  return <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
    <section className={box} aria-label="Avisos">
      <div className="flex items-center justify-between"><h3 className="text-base font-semibold text-slate-900">Avisos{unread ? ` (${unread} novo${unread > 1 ? "s" : ""})` : ""}</h3>
        {unread > 0 && <button type="button" onClick={() => void readAll()} className="text-xs text-blue-700 hover:underline">Marcar todos como lidos</button>}</div>
      <p className="text-xs text-slate-500">O sistema confere a conta de anúncios a cada 30 minutos e avisa quando algo precisa de você.</p>
      <div className="mt-3 space-y-2"><Problem text={error}/>
        {!alerts && !error && <Loading text="Carregando avisos…"/>}
        {alerts && !alerts.length && <p className="text-sm text-slate-500">Nenhum aviso. Está tudo certo por aqui.</p>}
        {alerts?.map(a => <article key={a.id} className={`rounded-lg border p-3 ${a.resolved_at ? "border-slate-200 opacity-60" : a.severity === "critical" ? "border-rose-200 bg-rose-50/40" : "border-amber-200 bg-amber-50/40"}`}>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><AlertTriangle size={14} className={a.severity === "critical" ? "text-rose-600" : "text-amber-600"} aria-hidden/>{a.title}{!a.read_at && <span className="rounded bg-blue-600 px-1.5 text-[10px] font-medium text-white">novo</span>}{a.resolved_at && <span className="rounded bg-emerald-100 px-1.5 text-[10px] font-medium text-emerald-800">resolvido</span>}</p>
          <p className="mt-1 text-sm text-slate-700">{a.message}</p>
          <p className="mt-1 text-[11px] text-slate-500">{alertKinds[a.kind]?.label} · {new Date(a.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p></article>)}
      </div>
    </section>
    <section className={box} aria-label="O que avisar">
      <h3 className="text-sm font-semibold text-slate-900">O que avisar</h3>
      {!settings ? <Loading text="Carregando…"/> : <div className="mt-2 space-y-2">
        {alertKindList.map(k => <label key={k} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={settings.kinds[k]} onChange={e => setSettings({ ...settings, kinds: { ...settings.kinds, [k]: e.target.checked } })}/>
          <span><span className="text-slate-800">{alertKinds[k].label}</span><span className="block text-xs text-slate-500">{alertKinds[k].hint}</span></span></label>)}
        <label className="block text-xs text-slate-700">Custo disparando: avisar quando passar de
          <select value={settings.spikeFactor} onChange={e => setSettings({ ...settings, spikeFactor: Number(e.target.value) })} className={`${field} mt-1`}>{[1.5, 2, 3].map(f => <option key={f} value={f}>{f.toLocaleString("pt-BR")}× a média</option>)}</select></label>
        <label className="flex items-center gap-2 text-sm text-slate-800"><input type="checkbox" checked={settings.whatsapp} onChange={e => setSettings({ ...settings, whatsapp: e.target.checked })}/>Mandar também no meu WhatsApp</label>
        <p className="text-[11px] text-slate-500">Vai para o WhatsApp de avisos da conta (o mesmo dos avisos de cobrança).</p>
        <button type="button" disabled={busy} onClick={() => void save(settings)} className="rounded-lg bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-40">{busy ? "Salvando…" : "Salvar"}</button>
        {notice && <p role="status" className="text-xs text-emerald-700">{notice}</p>}
      </div>}
    </section>
  </div>;
}

/* ---------- Payment of the ad account ---------- */
type Payment = { accountName: string; currency: string; status: { state: string; label: string; message: string }; amountSpent: number | null; spendCap: number | null; capLeft: number | null; balance: number | null; monthSpend: number | null; prepaid: boolean; paymentType: string | null; settingsUrl: string; activityUrl: string };
export function MetaPaymentPanel({ companyId }: { companyId?: string }) {
  const [data, setData] = useState<Payment | null>(null), [error, setError] = useState("");
  useEffect(() => { getJson<Payment>(tools(companyId, { view: "payment" })).then(setData).catch(e => setError(e.message)); }, [companyId]);
  if (error) return <div className={box}><Problem text={error}/></div>;
  if (!data) return <div className={box}><Loading text="Lendo o pagamento da conta…"/></div>;
  const ok = ["on_file", "prepaid"].includes(data.status.state);
  const used = data.spendCap && data.amountSpent !== null ? Math.min(100, (data.amountSpent / data.spendCap) * 100) : null;
  const tile = (label: string, value: string, hint?: string) => <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{value}</p>{hint && <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>}</div>;
  return <section className={`${box} space-y-4`} aria-label="Pagamento da conta">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="text-base font-semibold text-slate-900">Pagamento da conta · {data.accountName}</h3>
        <p className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>{data.status.label}</p>
        <p className="mt-1 max-w-xl text-xs text-slate-600">{data.status.message}</p></div>
      <div className="flex flex-wrap gap-2">
        <a href={data.settingsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white"><ExternalLink size={14}/>Forma de pagamento e limite</a>
        <a href={data.activityUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"><ExternalLink size={14}/>Cobranças e faturas</a>
      </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {tile("Gasto neste mês", money(data.monthSpend, data.currency))}
      {tile(data.prepaid ? "Saldo a pagar / usado" : "Valor a pagar agora", money(data.balance, data.currency), data.prepaid ? "Conta pré-paga: adicione saldo na Meta" : "Cobrado no próximo fechamento da Meta")}
      {tile("Limite de gasto da conta", data.spendCap ? money(data.spendCap, data.currency) : "Sem limite", data.spendCap ? `Faltam ${money(data.capLeft, data.currency)}` : "Os anúncios não param por limite")}
      {tile("Forma de pagamento", data.paymentType ?? "—", "Os dados do cartão ficam só na Meta")}
    </div>
    {used !== null && <div><div className="flex justify-between text-xs text-slate-600"><span>Uso do limite de gasto</span><span className="tabular-nums">{Math.round(used)}%</span></div>
      <div className="mt-1 h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${used >= 90 ? "bg-rose-600" : "bg-blue-600"}`} style={{ width: `${Math.max(2, used)}%` }}/></div>
      {used >= 90 && <p className="mt-1 text-xs text-rose-700">Quando chegar a 100%, todos os anúncios param. Aumente ou remova o limite em Forma de pagamento e limite.</p>}</div>}
    <p className="text-[11px] text-slate-500">Cobranças, notas e recibos ficam na Central de Cobrança da Meta: a Meta não libera esses documentos para outros sistemas. Por segurança, adicionar cartão ou mudar o limite é feito por você, direto na Meta.</p>
  </section>;
}

/* ---------- First WhatsApp message to form leads ---------- */
type LeadData = { settings: unknown; sends: { id: string; channel: string; status: string; detail: string | null; created_at: string }[]; official: boolean; templates: { name: string; language: string; category: string; body: string }[]; forms: { id: string; name: string }[] };
const sendStatus: Record<string, string> = { queued: "Enviando", sent: "Enviada", skipped: "Não enviada", failed: "Falhou" };
export function MetaLeadFirstMessage({ companyId }: { companyId?: string }) {
  const [data, setData] = useState<LeadData | null>(null), [s, setS] = useState<LeadMessageSettings>(defaultLeadMessage), [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { getJson<LeadData>(tools(companyId, { view: "lead_message" })).then(d => { setData(d); setS(readLeadMessage(d.settings)); }).catch(e => setError(e.message)); }, [companyId]);
  const template = data?.templates.find(t => t.name === s.templateName && t.language === s.language);
  const vars = template ? (template.body.match(/\{\{\d+\}\}/g) ?? []).length : 0;
  async function save(next: LeadMessageSettings) {
    setBusy(true); setNotice(""); setError("");
    try { const d = await post<{ settings: LeadMessageSettings }>(tools(companyId), { action: "lead_message_save", settings: next, confirm }); setS(readLeadMessage(d.settings)); setNotice(next.enabled ? "Primeira mensagem ligada. Cada lead novo recebe uma vez." : "Primeira mensagem desligada."); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  return <section className={box} aria-label="Primeira mensagem no WhatsApp">
    <h3 className="text-base font-semibold text-slate-900">Primeira mensagem no WhatsApp</h3>
    <p className="text-xs text-slate-500">Quem preencher o formulário do anúncio recebe uma mensagem no WhatsApp na hora, uma única vez. Quem responder cai no seu atendimento.</p>
    <div className="mt-3 space-y-3"><Problem text={error}/>
      {!data && !error && <Loading text="Carregando…"/>}
      {data && <>
        <fieldset><legend className="mb-1 text-xs font-medium text-slate-700">Enviar pelo</legend><div className="flex flex-wrap gap-2">
          {([["scanned", "WhatsApp conectado por QR Code"], ["official", "Número oficial (API da Meta)"]] as const).map(([v, l]) =>
            <button key={v} type="button" onClick={() => setS({ ...s, channel: v })} className={`rounded-lg border px-3 py-1.5 text-xs ${s.channel === v ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 text-slate-700"}`}>{l}</button>)}</div></fieldset>
        {s.channel === "scanned" ? <label className="block"><span className="mb-1 block text-xs font-medium text-slate-700">Mensagem (use {"{nome}"} e {"{empresa}"})</span>
          <textarea rows={3} maxLength={1000} value={s.text} onChange={e => setS({ ...s, text: e.target.value })} className={field}/></label>
          : !data.official ? <p className="text-sm text-amber-800">Conecte o número oficial em WhatsApp para usar esta opção.</p>
          : <>
            <label className="block"><span className="mb-1 block text-xs font-medium text-slate-700">Modelo aprovado pela Meta</span>
              <select value={template ? `${template.name}|${template.language}` : ""} onChange={e => { const [name, language] = e.target.value.split("|"); setS({ ...s, templateName: name ?? "", language: language ?? "pt_BR", parameters: [] }); }} className={field}>
                <option value="">Escolha um modelo</option>{data.templates.map(t => <option key={t.name + t.language} value={`${t.name}|${t.language}`}>{t.name} ({t.language})</option>)}</select></label>
            {template && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-xs text-slate-700">{template.body}</p>}
            {Array.from({ length: vars }, (_, i) => <label key={i} className="block text-xs text-slate-700">{`Valor de {{${i + 1}}}`} (pode usar {"{nome}"} e {"{empresa}"})
              <input value={s.parameters[i] ?? ""} maxLength={200} onChange={e => { const p = [...s.parameters]; p[i] = e.target.value; setS({ ...s, parameters: p }); }} className={`${field} mt-1`}/></label>)}
            <p className="text-[11px] text-slate-500">A Meta cobra por modelo enviado pelo número oficial, conforme a categoria.</p>
          </>}
        {data.forms.length > 1 && <fieldset><legend className="mb-1 text-xs font-medium text-slate-700">Formulários (nenhum marcado = todos)</legend>
          {data.forms.map(f => <label key={f.id} className="mr-3 inline-flex items-center gap-1.5 text-sm"><input type="checkbox" checked={s.forms.includes(f.id)} onChange={e => setS({ ...s, forms: e.target.checked ? [...s.forms, f.id] : s.forms.filter(x => x !== f.id) })}/>{f.name}</label>)}</fieldset>}
        <label className="block"><span className="mb-1 block text-xs font-medium text-slate-700">Como o formulário avisa que a pessoa será chamada no WhatsApp</span>
          <input value={s.consentNote} maxLength={500} onChange={e => setS({ ...s, consentNote: e.target.value })} placeholder='Ex.: Na tela final: "Vamos falar com você pelo WhatsApp"' className={field}/></label>
        <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={confirm} onChange={e => setConfirm(e.target.checked)}/>Confirmo que o formulário informa que a pessoa será chamada no WhatsApp (LGPD).</label>
        <div className="flex gap-2">
          <button type="button" disabled={busy || !confirm} onClick={() => void save({ ...s, enabled: true })} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">{s.enabled ? "Salvar alterações" : "Ligar primeira mensagem"}</button>
          {s.enabled && <button type="button" disabled={busy} onClick={() => void save({ ...s, enabled: false })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">Desligar</button>}
        </div>
        {notice && <p role="status" className="text-xs text-emerald-700">{notice}</p>}
        {data.sends.length > 0 && <div><h4 className="mt-2 text-xs font-semibold text-slate-700">Últimos envios</h4>
          <ul className="mt-1 divide-y divide-slate-100 text-xs">{data.sends.map(x => <li key={x.id} className="flex justify-between gap-2 py-1"><span className="text-slate-600">{new Date(x.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
            <span className={x.status === "sent" ? "text-emerald-700" : x.status === "failed" ? "text-rose-700" : "text-slate-600"}>{sendStatus[x.status] ?? x.status}{x.detail ? ` · ${x.detail}` : ""}</span></li>)}</ul></div>}
      </>}
    </div>
  </section>;
}
