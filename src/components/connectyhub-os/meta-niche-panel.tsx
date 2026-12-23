"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Building2, ExternalLink, Lightbulb, Loader2, Repeat2, Search, Sparkles } from "lucide-react";
import { adLibraryUrl, libraryMedia, libraryPlaces, type LibraryFilters } from "@/lib/meta/niche-model";
import { competitorFocus, competitorPeriods, competitorPlaces, competitorProfiles, type CompetitorFilters, type TrendResult } from "@/lib/meta/trend-policy";
import { readCompetitorReport, verifiedSite, type Cited, type Rival } from "@/lib/meta/competitor-report";
import { CreditNote } from "./meta-ai-templates";

/* Competitors and niche: audience size, Meta's Ad Library with filters and the AI research shown as cards. */

const box = "rounded-xl border border-slate-200 bg-white p-4";
const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900";
const label = "block text-xs font-medium text-slate-600";
const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40";
type Interest = { id: string; name: string; min: number | null; max: number | null; brazil: boolean };
type Niche = { niche: string | null; ownNiche: string | null; interests: Interest[]; notice: string | null };
type Job = { id: string; status: string; brief: { niche: string; region?: string; kind?: string; platform: string } & CompetitorFilters; result: TrendResult | null; created_at: string; charge_credits: number | null; error_message: string | null };
async function read<T>(url: string, init?: RequestInit): Promise<T> { const r = await fetch(url, { cache: "no-store", ...init }), d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível carregar."); return d as T; }
const people = (n: number | null) => n === null ? "—" : n >= 1e6 ? `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : n >= 1e3 ? `${Math.round(n / 1e3).toLocaleString("pt-BR")} mil` : n.toLocaleString("pt-BR");
const withCompany = (path: string, companyId?: string, extra: Record<string, string> = {}) => `${path}?${new URLSearchParams({ ...extra, ...(companyId ? { companyId } : {}) })}`;

/** Opens beside the panel, so the owner compares the ads without losing the page. Without popups it is a normal link. */
export function LibraryButton({ q, filters, children, small }: { q: string; filters?: LibraryFilters; children: React.ReactNode; small?: boolean }) {
  return <a href={adLibraryUrl(q, "BR", filters)} target="_blank" rel="noopener noreferrer" onClick={e => {
    if (window.innerWidth < 900 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const w = Math.min(1180, window.screen.availWidth - 80), h = window.screen.availHeight - 80;
    const opened = window.open("", "biblioteca-meta", `popup,width=${w},height=${h},left=${window.screen.availWidth - w - 20},top=30`);
    if (opened) { e.preventDefault(); opened.opener = null; opened.location.href = e.currentTarget.href; opened.focus(); }
  }} className={small ? "inline-flex items-center gap-1.5 rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50" : primary}>{children}<ExternalLink size={small ? 12 : 14}/></a>;
}
function Refs({ value, sources }: { value: Cited; sources: TrendResult["sources"] }) {
  return <>{value.refs.filter(n => sources[n - 1]).map(n => <a key={n} href={sources[n - 1].url} target="_blank" rel="noopener noreferrer" title={`Fonte: ${sources[n - 1].title}`} className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded bg-slate-100 px-1 align-text-top text-[10px] font-medium text-slate-600 hover:bg-blue-100 hover:text-blue-800">{n}</a>)}</>;
}
const tones = { good: "bg-emerald-50 text-emerald-900", gap: "bg-amber-50 text-amber-900", price: "bg-slate-50 text-slate-900" } as const;
function RivalCard({ rival, sources }: { rival: Rival; sources: TrendResult["sources"] }) {
  const site = verifiedSite(rival.site, sources);
  return <article className="flex flex-col rounded-xl border border-slate-200 p-4">
    <header className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><Building2 size={18}/></span>
      <div className="min-w-0"><h5 className="text-base font-semibold text-slate-900">{rival.name}</h5>
        <p className="flex flex-wrap gap-x-3 text-xs text-slate-500">{rival.site && (site ? <a href={site} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">{rival.site}</a> : <span>{rival.site}</span>)}{rival.instagram && <span>@{rival.instagram}</span>}</p></div></header>
    <dl className="mt-3 flex-1 space-y-2">{rival.facts.map((f, i) => <div key={i} className={f.tone ? `rounded-lg px-3 py-2 ${tones[f.tone]}` : ""}>
      <dt className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{f.label}</dt><dd className="text-sm leading-relaxed">{f.value.text}<Refs value={f.value} sources={sources}/></dd></div>)}</dl>
    <div className="mt-3"><LibraryButton small q={rival.name} filters={{ exact: true }}>Ver anúncios de {rival.name}</LibraryButton></div>
  </article>;
}
function Report({ result }: { result: TrendResult }) {
  const [tab, setTab] = useState<"rivals" | "ideas" | "sources">("rivals"), r = readCompetitorReport(result.text), s = result.sources;
  const tabs = [["rivals", r ? `Concorrentes (${r.rivals.length})` : "Análise"], ...(r && (r.ideas.length || r.patterns.length) ? [["ideas", "Ideias para você"]] : []), ["sources", `Fontes (${s.length})`]] as ["rivals" | "ideas" | "sources", string][];
  return <div className="space-y-4">
    {r && r.summary.length > 0 && <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm leading-relaxed text-slate-800">{r.summary.map((x, i) => <p key={i}>{x.text}<Refs value={x} sources={s}/></p>)}</div>}
    <div role="tablist" aria-label="Partes da análise" className="flex flex-wrap gap-2">{tabs.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-full border px-3 py-1.5 text-sm ${tab === id ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>{name}</button>)}</div>
    {tab === "rivals" && (r ? <div className="grid gap-3 md:grid-cols-2">{r.rivals.map((x, i) => <RivalCard key={i} rival={x} sources={s}/>)}</div>
      : <div className="max-w-3xl space-y-2 text-sm leading-relaxed text-slate-800">{result.text.split(/\n+/).map(l => l.replace(/^\s*#{1,6}\s+/, "").replace(/\*\*/g, "").replace(/^\s*[*•-]\s+/, "• ").trim()).filter(l => l && !/^-{3,}$/.test(l)).map((l, i) => <p key={i}>{l}</p>)}</div>)}
    {tab === "ideas" && r && <div className="space-y-4">
      {r.ideas.length > 0 && <div className="grid gap-3 md:grid-cols-3">{r.ideas.map((x, i) => <article key={i} className="rounded-xl border border-slate-200 p-4"><Lightbulb size={18} className="text-amber-600"/>{x.title && <h5 className="mt-2 text-sm font-semibold text-slate-900">{x.title}</h5>}<p className="mt-1 text-sm leading-relaxed text-slate-700">{x.how.text}<Refs value={x.how} sources={s}/></p></article>)}</div>}
      {r.patterns.length > 0 && <div><h5 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Repeat2 size={16} className="text-blue-700"/>O que quase todos fazem igual</h5><ul className="mt-2 space-y-1.5">{r.patterns.map((x, i) => <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800">{x.text}<Refs value={x} sources={s}/></li>)}</ul></div>}
    </div>}
    {tab === "sources" && <div className="space-y-3">
      <ol className="grid gap-2 sm:grid-cols-2">{s.map((x, i) => <li key={i} className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><span className="text-xs text-slate-500">{i + 1}</span><a className="truncate text-blue-700 hover:underline" href={x.url} target="_blank" rel="noopener noreferrer">{x.title}</a></li>)}</ol>
    </div>}
    {r && r.limits.length > 0 && <p className="text-xs text-slate-500">O que não deu para confirmar: {r.limits.map(x => x.text).join(" ")}</p>}
    {result.attribution && <iframe title="Sugestões de pesquisa do Google" className="h-16 w-full border-0" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={result.attribution}/>}
  </div>;
}
function Pick<K extends string>({ name, value, options, onChange }: { name: string; value: K; options: Record<K, string> | readonly K[]; onChange: (v: K) => void }) {
  const list = (Array.isArray(options) ? options.map(o => [o, o]) : Object.entries(options)) as [K, string][];
  return <label className={label}>{name}<select className={field} value={value} onChange={e => onChange(e.target.value as K)}>{list.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;
}

export function MetaNichePanel({ companyId }: { companyId?: string }) {
  const [data, setData] = useState<Niche | null>(null), [q, setQ] = useState(""), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const [library, setLibrary] = useState<LibraryFilters>({ media: "all", place: "all" });
  const [jobs, setJobs] = useState<Job[]>([]), [busy, setBusy] = useState(false), [aiError, setAiError] = useState(""), [selected, setSelected] = useState("");
  const [quote, setQuote] = useState<{ estimate: number; reservation: number; internal: boolean } | null>(null), [quoting, setQuoting] = useState(true);
  const [subject, setSubject] = useState<string | null>(null), [region, setRegion] = useState(""), [platform, setPlatform] = useState<(typeof competitorPlaces)[number]>("Todos os canais");
  const [filters, setFilters] = useState<Required<Omit<CompetitorFilters, "count">> & { count: "3" | "5" | "8" }>({ period: "any", profile: "any", focus: [], count: "5", only: "", exclude: "" });
  const trends = withCompany("/api/dashboard/meta-trends", companyId), competitors = (list: Job[]) => list.filter(j => j.brief.kind === "competitors");
  const load = useCallback((query: string) => read<Niche>(withCompany("/api/dashboard/meta-ads-tools", companyId, { view: "niche", ...(query ? { q: query } : {}) }))
    .then(d => { setData(d); setError(""); }).catch(e => setError(e.message)).finally(() => setLoading(false)), [companyId]);
  useEffect(() => { void load(""); }, [load]);
  useEffect(() => {
    read<{ jobs: Job[] }>(trends).then(d => setJobs(competitors(d.jobs))).catch(() => undefined);
    read<NonNullable<typeof quote>>(withCompany("/api/dashboard/meta-trends", companyId, { view: "quote" })).then(setQuote).catch(() => undefined).finally(() => setQuoting(false));
  }, [trends, companyId]);
  const current = jobs.find(j => j.id === selected) ?? jobs[0], topic = (subject ?? data?.niche ?? "").trim(), running = jobs.some(j => !["completed", "failed"].includes(j.status));
  const search = (query: string) => { setLoading(true); setSubject(null); if (!query) setQ(""); void load(query); };
  async function analyze() {
    setBusy(true); setAiError(""); const id = crypto.randomUUID(); setSelected(id);
    try {
      const d = await read<{ jobs: Job[] }>(trends, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId: id, niche: topic, country: "Brasil", platform, kind: "competitors", region: region.trim(), ...filters, count: Number(filters.count) }) });
      setJobs(competitors(d.jobs));
    } catch (e) { setAiError(e instanceof Error ? e.message : "Análise indisponível."); } finally { setBusy(false); }
  }
  const max = Math.max(1, ...(data?.interests ?? []).map(i => i.max ?? 0)), chips = (b: Job["brief"]) => [b.region, b.platform, b.period && competitorPeriods[b.period], b.profile && competitorProfiles[b.profile], ...(b.focus ?? []).map(f => competitorFocus[f]), b.only && `Só: ${b.only}`, b.exclude && `Sem: ${b.exclude}`].filter(Boolean) as string[];
  return <div className="space-y-4">
    <section className={box} aria-label="Nicho">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h3 className="text-base font-semibold text-slate-900">{data?.niche ? `Nicho: ${data.niche}` : "Nicho"}</h3>
          <p className="text-xs text-slate-500">{data?.ownNiche && data.niche === data.ownNiche ? "Carregado do ramo da sua empresa. Pesquise um produto para ver algo mais específico." : data?.ownNiche ? <button type="button" className="text-blue-700 underline" onClick={() => search("")}>Voltar para o meu nicho ({data.ownNiche})</button> : "Digite um nicho para pesquisar."}</p></div>
        <form className="flex w-full gap-2 sm:w-auto" onSubmit={e => { e.preventDefault(); search(q.trim()); }}>
          <input value={q} onChange={e => setQ(e.target.value)} maxLength={80} placeholder="Ex.: agente de IA, implante dentário" aria-label="Pesquisar outro nicho ou produto" className={`${field} mt-0 min-w-0 flex-1 sm:w-72`}/>
          <button type="submit" disabled={q.trim().length < 2 || loading} className={primary}><Search size={14}/>Buscar</button>
        </form>
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {loading && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>Lendo o nicho…</p>}
      {data?.niche && !loading && <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div><h4 className="text-sm font-semibold text-slate-800">Anúncios dos concorrentes agora</h4>
          <p className="mb-3 text-xs text-slate-500">A Meta não deixa mostrar os anúncios de outras empresas dentro de outro sistema. O botão abre a Biblioteca oficial ao lado do painel, já com a sua pesquisa e os mais vistos primeiro.</p>
          <div className="grid gap-3 sm:grid-cols-2"><Pick name="Formato" value={library.media ?? "all"} options={libraryMedia} onChange={media => setLibrary({ ...library, media })}/><Pick name="Onde aparece" value={library.place ?? "all"} options={libraryPlaces} onChange={place => setLibrary({ ...library, place })}/></div>
          <div className="mt-3"><LibraryButton q={data.niche} filters={library}>Ver anúncios de &quot;{data.niche}&quot;</LibraryButton></div>
          <p className="mt-3 text-xs text-slate-500">Dica: anúncio que roda há mais tempo costuma ser o que dá resultado. Repare na oferta, na chamada e no formato.</p>
        </div>
        <div><h4 className="text-sm font-semibold text-slate-800">Tamanho do público</h4>
          <p className="mb-3 text-xs text-slate-500">Quantas pessoas a Meta conta como interessadas nos assuntos que o seu cliente acompanha{data.interests.some(i => i.brazil) ? ", no Brasil, com 18 anos ou mais" : ""}. Mostra o tamanho do mercado, não vendas.</p>
          {data.notice && <p className="text-sm text-amber-800">{data.notice}</p>}
          {!data.notice && !data.interests.length && <p className="text-sm text-slate-600">A Meta não tem um público com esse nome. Isso é normal para assuntos muito específicos: tente uma palavra mais ampla, como o produto principal.</p>}
          <ul className="space-y-2.5">{data.interests.map(i => <li key={i.id} className="text-sm">
            <div className="flex justify-between gap-2"><span className="truncate text-slate-800">{i.name}</span><span className="shrink-0 tabular-nums text-slate-600">{people(i.min)} a {people(i.max)}{i.brazil ? "" : " no mundo"}</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${Math.max(2, ((i.max ?? 0) / max) * 100)}%` }}/></div></li>)}</ul>
        </div>
      </div>}
    </section>
    <section className={box} aria-label="Análise dos concorrentes com IA">
      <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Sparkles size={18} className="text-violet-600"/>Análise dos concorrentes com IA</h3>
      <p className="text-xs text-slate-500">A IA pesquisa no Google quem vende o mesmo que você e mostra preços, ofertas, brechas e ideias, com as fontes. Não publica nada.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className={`${label} sm:col-span-2`}>O que pesquisar<input value={subject ?? data?.niche ?? ""} onChange={e => setSubject(e.target.value)} maxLength={200} placeholder="Ex.: agente de IA para WhatsApp" className={field}/></label>
        <label className={label}>Cidade ou estado (opcional)<input value={region} onChange={e => setRegion(e.target.value)} maxLength={120} placeholder="Ex.: Campinas, SP" className={field}/></label>
        <Pick name="Onde divulgam" value={platform} options={competitorPlaces} onChange={setPlatform}/>
        <Pick name="Informação de" value={filters.period} options={competitorPeriods} onChange={period => setFilters({ ...filters, period })}/>
        <Pick name="Tamanho das empresas" value={filters.profile} options={competitorProfiles} onChange={profile => setFilters({ ...filters, profile })}/>
        <Pick name="Quantas empresas" value={filters.count} options={{ "3": "3 empresas", "5": "5 empresas", "8": "8 empresas" }} onChange={count => setFilters({ ...filters, count })}/>
        <label className={label}>Não mostrar (opcional)<input value={filters.exclude} onChange={e => setFilters({ ...filters, exclude: e.target.value })} maxLength={200} placeholder="Ex.: minha empresa, Zaia" className={field}/></label>
        <label className={`${label} sm:col-span-2`}>Já sei quem são (opcional)<input value={filters.only} onChange={e => setFilters({ ...filters, only: e.target.value })} maxLength={200} placeholder="Nomes ou sites separados por vírgula" className={field}/></label>
        <fieldset className="sm:col-span-2"><legend className={label}>Dar mais atenção a</legend><div className="mt-1.5 flex flex-wrap gap-2">{(Object.keys(competitorFocus) as (keyof typeof competitorFocus)[]).map(k => { const on = filters.focus.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => setFilters({ ...filters, focus: on ? filters.focus.filter(x => x !== k) : [...filters.focus, k] })} className={`rounded-full border px-3 py-1.5 text-xs ${on ? "border-blue-600 bg-blue-50 font-semibold text-blue-800" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>{competitorFocus[k]}</button>; })}</div></fieldset>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy || topic.length < 3 || running} onClick={() => void analyze()} className={primary}>{busy ? <><Loader2 size={14} className="animate-spin"/>Pesquisando, leva até 2 minutos…</> : <>Analisar concorrentes<ArrowRight size={14}/></>}</button>
        <CreditNote quote={quote} loading={quoting}/>
      </div>
      {aiError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{aiError}</p>}
    </section>
    {current && <section className={`${box} space-y-4`} aria-label="Resultado da análise">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h4 className="text-base font-semibold text-slate-900">{current.brief.niche}</h4>
          <p className="text-xs text-slate-500">{new Date(current.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {current.charge_credits === null ? "consumo em processamento" : `${current.charge_credits.toLocaleString("pt-BR")} créditos`}</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5">{chips(current.brief).map(c => <span key={c} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">{c}</span>)}</p></div>
        {jobs.length > 1 && <label className={`${label} w-full sm:w-72`}>Análises anteriores<select className={field} value={current.id} onChange={e => setSelected(e.target.value)}>{jobs.map(j => <option key={j.id} value={j.id}>{new Date(j.created_at).toLocaleDateString("pt-BR")} · {j.brief.niche}{j.brief.region ? ` · ${j.brief.region}` : ""}</option>)}</select></label>}
      </div>
      {current.error_message && <p className="text-sm text-amber-800">{current.error_message}</p>}
      {!current.result && !current.error_message && <p className="text-sm text-slate-600">Análise em andamento. Volte em instantes; não precisa repetir.</p>}
      {current.result && <Report key={current.id} result={current.result}/>}
    </section>}
  </div>;
}
