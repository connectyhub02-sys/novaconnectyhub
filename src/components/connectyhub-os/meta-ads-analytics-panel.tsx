"use client";
import { AdsLogo, AdsTitle } from "@/components/brand/ads-brand";
import { MetaAdsManager } from "./meta-ads-manager";
import { MetaCatalogAds } from "./meta-catalog-ads";
import { MetaDateRange, initialRange, type DateRangeValue } from "./meta-date-range";
import { MetaAdBuilder } from "./meta-ad-builder";
import { MetaAssistedCampaign } from "./meta-assisted-campaign";
import { MetaManagerCampaign } from "./meta-manager-campaign";
import { BudgetEditButton, CampaignControlDialog, CampaignSwitch, type ControlRequest } from "./meta-campaign-controls";
import { useEffect, useState } from "react";
import { ArrowUpDown, Building2, CircleDollarSign, Eye, Info, Megaphone, MessagesSquare, MousePointerClick, Plus, RefreshCw, Search, SlidersHorizontal, Sparkles, Target, Users, Gauge, ClipboardList, Trophy, UsersRound, LayoutTemplate, ShoppingBag, BellRing, CreditCard, Telescope, ScanSearch, X } from "lucide-react";
import { EmptyState } from "./ui-kit";
import type { MetaAdsAnalytics } from "@/lib/meta/ads-analytics";
import { PageHeader, Panel } from "./panel-primitives";
import { PanelTabs } from "./panel-tabs";
import { MetaPixelPanel } from "./meta-pixel-panel";
import { MetaPixelEvents } from "./meta-pixel-events";
import { MetaPixelQuality } from "./meta-quality";
import { MetaAdsLeadsPanel } from "./meta-ads-leads-panel";
import { MetaFormTemplates } from "./meta-form-templates";
import { MetaLeadResults } from "./meta-lead-results";
import { MetaAudiencesPanel } from "./meta-audiences-panel";
import { MetaCampaignTemplates } from "./meta-campaign-templates";
import { MetaAlertsPanel, MetaLeadFirstMessage, MetaPaymentPanel } from "./meta-ads-watch";
import { MetaNichePanel } from "./meta-niche-panel";
import type { CampaignTemplate } from "@/lib/meta/campaign-templates";

const number = (n: number | null | undefined, digits = 0) => n == null ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: digits });
const date = (value: string) => value.split("-").reverse().join("/");

export function MetaAdsAnalyticsPanel({ companyId, admin = false }: { companyId?: string; admin?: boolean }) {
  const [report, setReport] = useState<MetaAdsAnalytics | null>(null);
  const [account, setAccount] = useState(""), [range, setRange] = useState<DateRangeValue>(() => initialRange());
  const [query, setQuery] = useState(() => new URLSearchParams({ since: range.since, until: range.until }).toString()), [revision, setRevision] = useState(0), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [ai, setAi] = useState(""), [aiBusy, setAiBusy] = useState(false);
  const endpoint = `/api/dashboard/meta-analytics?${query}${companyId ? `&companyId=${encodeURIComponent(companyId)}` : ""}`;
  const integrationHref = admin ? "/admin/meta" : "/dashboard/integracoes#meta-ads-guiado";
  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: abort.signal }).then(async response => {
      const data = await response.json();
      if (abort.signal.aborted) return;
      if (!response.ok) throw new Error(data.error || "Não foi possível consultar os dados.");
      setReport(data); setAccount(data.selectedAccountId); setError(""); setAi("");
    }).catch(e => { if (!abort.signal.aborted) { setError(e.message || "Falha de conexão."); setReport(null); } })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [endpoint, revision]);
  // Changing the account or the period reloads the report by itself; the refresh button repeats the current query.
  function refresh(next: { account?: string; range?: DateRangeValue } = {}) {
    const a = next.account ?? account, r = next.range ?? range;
    const p = new URLSearchParams();
    if (a) p.set("accountId", a);
    p.set("since", r.since); p.set("until", r.until);
    setQuery(p.toString()); setLoading(true); setError(""); setAi(""); setReport(null); setRevision(n => n + 1);
  }
  async function analyze() {
    if (!report) return;
    setAiBusy(true); setAi("");
    try {
      const r = await fetch("/api/dashboard/traffic/ai-analysis", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId:crypto.randomUUID(), platform: "meta", ...(companyId ? { companyId } : {}), accountId: report.selectedAccountId, since: report.period.since, until: report.period.until }) });
      const data = await r.json(); if (!r.ok) throw new Error(data.error || "Análise indisponível.");
      setAi(`${data.analysis.text}\n\nCréditos utilizados: ${data.analysis.usage?.chargeCredits ?? "Em conferência"}`);
    } catch (e) { setAi(e instanceof Error ? e.message : "Análise indisponível."); } finally { setAiBusy(false); }
  }
  const money = (n: number | null | undefined) => n == null ? "—" : report?.account.currency
    ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: report.account.currency }).format(n) : `${number(n, 2)} (moeda não informada)`;
  const t = report?.totals;
  const notConnected = !loading && !report && Boolean(error);
  const maxSpend = Math.max(1, ...(report?.daily.map(d => d.spend) || []));
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [tab, setTab] = useState<MetaAdsTab>("campaigns");
  const [assistedStart, setAssistedStart] = useState<"LEAD_FORM" | null>(null);
  const [preset, setPreset] = useState<CampaignTemplate | null>(null);
  const [filter, setFilter] = useState<"all" | "active" | "off">("all"), [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "spend", desc: true });
  function openMode(next: MetaAdsTab) { setTab(next); requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" })); }
  const rows = (report?.campaignList ?? [])
    .filter(c => filter === "all" || (filter === "active" ? c.status === "ACTIVE" : c.status !== "ACTIVE"))
    .filter(c => !search.trim() || c.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => { const va = sortValue(a, sort.key), vb = sortValue(b, sort.key); return (va === vb ? 0 : va > vb ? 1 : -1) * (sort.desc ? -1 : 1); });
  const activeCount = (report?.campaignList ?? []).filter(c => c.status === "ACTIVE").length;
  const payOk = report?.adsPayment?.state === "on_file" && (!report.adsPayment.currency || report.adsPayment.currency === "BRL");
  const header = (key: SortKey, label: string, right = true) => <th scope="col" className={`whitespace-nowrap px-3 py-2 font-medium ${right ? "text-right" : ""} ${key === "name" ? "sticky left-0 z-[2] bg-slate-50 shadow-[1px_0_0_#E2E8F0]" : ""}`}>
    <button type="button" className="inline-flex items-center gap-1 hover:text-slate-900" onClick={() => setSort(s => ({ key, desc: s.key === key ? !s.desc : true }))}>{label}{sort.key === key ? <span aria-hidden className="text-blue-600">{sort.desc ? "↓" : "↑"}</span> : <ArrowUpDown size={11} className="text-slate-300"/>}</button></th>;
  const manager = report?.manager;
  const [control, setControl] = useState<ControlRequest | null>(null), [controlNotice, setControlNotice] = useState("");
  // Changes are allowed only on the ad account connected to the company (the one the server writes to).
  const canControl = Boolean(report && report.connectedAccountId === report.selectedAccountId);
  return <div data-ads="meta" className="space-y-3">
    {notConnected ? <><PageHeader eyebrow="Anúncios e resultados" mark={<AdsLogo brand="meta" size={30}/>} title="Meta Ads" description="Anúncios no Instagram e Facebook, e os clientes que eles trazem."/>
      <EmptyState icon={Megaphone} tone="blue" title="Conecte o Facebook para ver seus anúncios" description="Gasto, alcance e clientes de cada campanha, e criação de anúncios com ou sem IA." action={{ label: "Conectar Facebook", href: integrationHref }}>
        <p className="mt-3 text-xs text-slate-500">{error}</p>
      </EmptyState></> : <>
    <form className="ch-ads-head flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm" onSubmit={e => { e.preventDefault(); refresh(); }}>
      <AdsTitle brand="meta"/>
      <label className="flex min-w-44 max-w-xs flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700"><Building2 size={14} className="shrink-0 text-blue-600"/><span className="sr-only">Conta de anúncios</span>
        <select aria-label="Conta de anúncios" className="min-w-0 flex-1 truncate bg-transparent outline-none" value={account} disabled={loading || aiBusy} onChange={e => { setAccount(e.target.value); refresh({ account: e.target.value }); }}>
          {!report?.accounts.length && <option value={account}>{account || "Conta da conexão Meta"}</option>}
          {report?.accounts.map(a => <option key={a.id} value={a.id}>{a.label} · {a.id.replace("act_", "")}{a.id === report.connectedAccountId ? " · cria campanhas" : ""}</option>)}
        </select></label>
      <MetaDateRange value={range} disabled={loading || aiBusy} onChange={r => { const reload = r.since !== range.since || r.until !== range.until; setRange(r); if (reload) refresh({ range: r }); }}/>
      <button aria-label="Atualizar relatório" title="Atualizar relatório" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50" disabled={loading || aiBusy}><RefreshCw size={14} className={loading ? "animate-spin" : ""}/></button>
      {report && <span className="hidden text-[11px] text-slate-500 md:inline">Atualizado {new Date(report.fetchedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>}
      <span className="flex-1"/>
      {report && <a href={report.adsPayment?.url || "https://business.facebook.com/billing_hub/payment_settings"} target="_blank" rel="noopener noreferrer" title={report.adsPayment?.message || "Confira a cobrança na Meta."}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${payOk ? "bg-emerald-50 text-emerald-700" : "bg-red-600 text-white ring-2 ring-red-300 animate-pulse"}`}><CircleDollarSign size={13}/>{report.adsPayment?.label ?? (payOk ? "Pagamento ok" : "Conferir pagamento")} ↗</a>}
      <div className="flex flex-wrap gap-2 sm:ml-auto"><button type="button" aria-expanded={showAnalysis} aria-controls="analise-ia" disabled={!report} onClick={() => setShowAnalysis(v => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"><ScanSearch size={14}/>Analisar todas as minhas campanhas com IA</button>
      <button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700" onClick={() => openMode("agent")}><Sparkles size={14}/>Criar campanha</button></div>
    </form>
    {showAnalysis && report && <section id="analise-ia" aria-label="Análise com IA" className="rounded-xl border border-violet-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-2"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white"><ScanSearch size={16}/></span>
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold text-slate-900">A IA analisa todo o seu painel de campanhas</h2>
          <p className="text-xs text-slate-500">{report.account.name} · {date(report.period.since)} a {date(report.period.until)}</p></div>
        <button type="button" aria-label="Fechar análise" className="rounded-md p-1 text-slate-500 hover:bg-slate-100" onClick={() => setShowAnalysis(false)}><X size={16}/></button></div>
      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-600">
        <li>{report.status === "ready" ? `Lê as ${report.campaigns.length} campanha(s) que tiveram resultado no período: gasto, cliques, conversas, leads e vendas de cada uma.` : "Sem dados suficientes para recomendar mudanças de investimento."}</li>
        <li>{report.pixel?.enabled ? report.pixel.testMode ? "O Pixel está em teste; esses eventos não são vendas atribuídas." : "Acompanhe falhas e recebimento de eventos antes de avaliar conversões." : "Configure e valide a medição antes de analisar conversões."}</li>
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50" disabled={aiBusy || loading || report.status !== "ready"} onClick={analyze}><Sparkles size={13}/>{aiBusy ? "Analisando…" : ai ? "Analisar de novo" : "Analisar agora"}</button>
        <p className="text-[11px] text-slate-500">Usa créditos de IA do seu plano. Nada é executado sem sua aprovação.</p></div>
      {ai && <p role="status" className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs">{ai}</p>}
    </section>}
    {report?.adsPayment && !payOk && <section role="alert" aria-label="Conta de anúncios precisa de ajuste" className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-white"><CircleDollarSign size={20}/></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-red-900">{report.adsPayment.label ?? "Conferir pagamento"}: as campanhas não rodam enquanto isso não for resolvido</p>
        <p className="mt-0.5 text-xs leading-5 text-red-800">{report.adsPayment.message}</p>
        {report.accountHealth && <WorkingAccountChoice health={report.accountHealth} report={report} companyId={companyId} onSwitched={() => refresh()}/>}
      </div>
      <a href={report.adsPayment.url || "https://business.facebook.com/billing_hub/payment_settings"} target="_blank" rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-700">Resolver na Meta (esta conta) ↗</a>
    </section>}
    {report?.accountSwitch && <section aria-label="Conta de anúncios trocada automaticamente" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-900">
      <p className="text-sm font-semibold">Trocamos sozinhos a conta que cria campanhas</p>
      <p>A conta <strong>{report.accountSwitch.fromLabel}</strong> não podia mais criar campanhas ({report.accountSwitch.reason}). Desde {new Date(report.accountSwitch.at).toLocaleString("pt-BR")}, as campanhas novas são criadas em <strong>{report.accountSwitch.toLabel}</strong>. A conta antiga continua na lista só para ver relatórios; nada foi apagado ou pausado.</p>
    </section>}
    <section aria-label="Estratégia para o ramo" className="relative flex flex-wrap items-center gap-3 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-blue-600 text-white"><Target size={16}/></span>
        <div className="leading-tight"><p className="flex items-center gap-1 text-sm font-semibold text-slate-900">Estratégia para o seu ramo
          <span className="group inline-flex sm:relative">
            <button type="button" aria-label="Ver a estratégia" className="rounded-full text-blue-600 hover:text-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"><Info size={14}/></button>
            <span role="tooltip" className="pointer-events-none invisible absolute left-0 top-full z-30 w-80 max-w-full sm:top-6 sm:max-w-[85vw] rounded-xl border border-slate-200 bg-white p-3 text-left text-xs font-normal leading-5 text-slate-600 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <strong className="block text-sm text-slate-900">{manager?.activityLabel ? `Meta Ads para ${manager.focus ?? manager.activityLabel.toLowerCase()}` : "Meta Ads"}</strong>
              {manager?.activityLabel ? "Ponto de partida usado pela criação com IA e pela campanha assistida. Você revisa tudo antes de publicar." : "Defina o ramo de atuação da empresa para receber sugestões do seu mercado."}
              {manager?.goal ? <span className="mt-1.5 block"><b className="text-slate-800">Objetivo:</b> {manager.goal}</span> : null}
              {manager?.structure ? <span className="mt-1 block"><b className="text-slate-800">Estrutura:</b> {manager.structure}</span> : null}
              <span className="mt-2 block text-[11px] text-slate-500">Cria campanhas pausadas. Ativar e mudar verba sempre dependem da sua aprovação.</span>
            </span>
          </span></p>
          <p className="text-[11px] text-slate-500">{manager?.activityLabel ? `Sugestões para ${manager.focus ?? manager.activityLabel}` : "Ramo de atuação não definido"}</p></div>
      </div>
    </section></>}
    {loading && <p role="status" className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">Consultando a conta e os registros desta empresa…</p>}
    {error && !notConnected && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{error} <a className="underline" href={integrationHref}>Ver conexão Meta</a></p>}
    {report && <>
      {report.errors.map(e => <p key={e} role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{e}</p>)}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Kpi tone="teal" icon={CircleDollarSign} label="Valor gasto" value={money(t?.spend)} hint={t?.cpm != null ? `CPM ${money(t.cpm)}` : "no período"}/>
        <Kpi tone="sky" icon={Eye} label="Impressões" value={number(t?.impressions)} hint="exibições"/>
        <Kpi tone="blue" icon={MousePointerClick} label="Cliques" value={number(t?.clicks)} hint={t?.ctr != null ? `CTR ${number(t.ctr, 2)}%` : "no período"}/>
        <Kpi tone="violet" icon={MessagesSquare} label="Conversas" value={number(t?.conversations)} hint="iniciadas por mensagem"/>
        <Kpi tone="indigo" icon={Users} label="Leads" value={number(t?.leads, 2)} hint={report.crm?.imported ? `${number(report.crm.imported)} no CRM` : "atribuídos pela Meta"}/>
        <Kpi tone="amber" icon={Target} label="Custo por lead" value={money(t?.cpl)} hint={t?.roas ? `ROAS ${number(t.roas, 2)}×` : "investido ÷ leads"}/>
      </div>
    </>}
    {!notConnected && <PanelTabs variant="menu" label="Meta Ads" value={tab} onChange={setTab} items={[
      { id: "campaigns", label: "Campanhas", icon: Megaphone }, { id: "results", label: "Retorno em vendas", shortLabel: "Retorno", icon: Trophy },
      { id: "agent", label: "Criar campanha com IA", shortLabel: "Com IA", icon: Sparkles }, { id: "templates", label: "Modelos", icon: LayoutTemplate },
      { id: "assisted", label: "Campanha assistida", shortLabel: "Assistida", icon: MessagesSquare }, { id: "manual", label: "Criar manual", shortLabel: "Manual", icon: SlidersHorizontal },
      { id: "catalog", label: "Catálogo", icon: ShoppingBag },
      { id: "audiences", label: "Públicos", icon: UsersRound },
      { id: "measurement", label: "Medição e pixel", shortLabel: "Pixel", icon: Gauge },
      { id: "leads", label: "Formulários Lead Ads", shortLabel: "Lead Ads", icon: ClipboardList },
      { id: "niche", label: "Concorrentes e nicho", shortLabel: "Concorrentes", icon: Telescope },
      { id: "alerts", label: "Avisos", icon: BellRing },
      { id: "payment", label: "Pagamento da conta", shortLabel: "Pagamento", icon: CreditCard },
    ]}/>}
    {tab === "campaigns" && report && <>
      {/* The connected account gets the full Ads Manager (campaigns, ad sets, ads); other accounts are read-only. */}
      {report.connectedAccountId === report.selectedAccountId ? <MetaAdsManager companyId={companyId} period={report.period} compare={range.compare} datePreset={range.preset === "custom" ? "last_30d" : range.preset} onCreate={() => openMode("assisted")}
        onDatePreset={p => { if (p === "custom") return; const r = { ...range, ...initialRange(p), compare: range.compare }; setRange(r); refresh({ range: r }); }}/> :
      <section aria-label="Campanhas" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <button type="button" onClick={() => openMode("assisted")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"><Plus size={14}/>Criar</button>
          <div role="group" aria-label="Filtrar campanhas" className="flex rounded-lg ring-1 ring-slate-200">
            {([["all", "Todas"], ["active", `Ativas · ${activeCount}`], ["off", "Desativadas"]] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`px-2.5 py-1 text-xs first:rounded-l-lg last:rounded-r-lg ${filter === id ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600 hover:bg-slate-50"}`}>{label}</button>)}
          </div>
          <label className="flex min-w-40 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1 text-xs"><Search size={13} className="text-slate-400"/><span className="sr-only">Buscar campanha</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar campanha" className="w-full bg-transparent outline-none"/></label>
          <span className="text-[11px] text-slate-500">{date(report.period.since)} a {date(report.period.until)}</span>
        </div>
        {controlNotice && <p role="status" className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{controlNotice}<button type="button" className="text-emerald-700 underline" onClick={() => setControlNotice("")}>OK</button></p>}
        {!canControl && report.campaignList.length > 0 && <p className="mx-3 mb-2 text-[11px] text-slate-500">Para ligar, desligar ou mudar orçamento, selecione a conta conectada a esta empresa.</p>}
        {!report.campaignList.length ? <p className="px-3 pb-4 text-sm text-slate-500">{report.status === "error" ? "Métricas indisponíveis. Atualize após corrigir o aviso acima." : "Nenhuma campanha nesta conta ainda. Use Criar campanha."}</p> :
        <div role="region" aria-label="Tabela de campanhas, role para o lado para ver todas as métricas" tabIndex={0} className="max-h-[520px] overflow-auto"><table className="w-full min-w-[1720px] text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 text-slate-500"><tr>
            <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Ligar ou desligar</span></th><th scope="col" className="px-3 py-2 font-medium">Status</th>{header("name", "Campanha", false)}<th scope="col" className="px-3 py-2 font-medium">Objetivo</th>
            {header("budget", "Orçamento")}{header("results", "Resultados")}{header("cost", "Custo por resultado")}{header("spend", "Valor gasto")}{header("impressions", "Impressões")}{header("clicks", "Cliques")}{header("ctr", "CTR")}{header("cpc", "Custo por clique")}{header("cpm", "CPM")}
            {header("conversations", "Conversas")}{header("leads", "Leads")}{header("cpl", "Custo por lead")}{header("purchases", "Compras")}{header("purchaseValue", "Valor das compras")}{header("roas", "ROAS")}
          </tr></thead>
          <tbody>{rows.map(c => { const m = c.metrics, r = result(c); return <tr key={c.id} className="border-t border-slate-100 odd:bg-white even:bg-[#FBFCFE] hover:bg-[#F5F9FF]">
            <td className="px-3 py-2"><CampaignSwitch on={c.status === "ACTIVE"} disabled={!canControl || !c.status || ["ARCHIVED", "DELETED"].includes(c.status)} label={c.status === "ACTIVE" ? `Pausar ${c.name}` : `Ativar ${c.name}`} onClick={() => setControl({ kind: c.status === "ACTIVE" ? "pause" : "activate", campaignId: c.id, name: c.name })}/></td>
            <td className="whitespace-nowrap px-3 py-2"><StatusPill status={c.status}/></td>
            <td className="sticky left-0 z-[1] max-w-40 bg-inherit sm:max-w-72 px-3 py-2 shadow-[1px_0_0_#E2E8F0]"><p className="truncate font-medium text-blue-700" title={c.name}>{c.name}</p><p className="text-[10px] text-slate-400">{c.id}</p></td>
            <td className="whitespace-nowrap px-3 py-2 text-slate-600">{objective(c.objective)}</td>
            <td className="whitespace-nowrap px-3 py-2 text-right">{c.dailyBudget != null ? <>{money(c.dailyBudget)}<BudgetEditButton disabled={!canControl} onClick={() => setControl({ kind: "budget", campaignId: c.id, name: c.name })}/><p className="text-[10px] text-slate-400">Diário</p></> : c.lifetimeBudget != null ? <>{money(c.lifetimeBudget)}<p className="text-[10px] text-slate-400">Total</p></> : <span className="text-slate-400">No conjunto</span>}</td>
            <td className="whitespace-nowrap px-3 py-2 text-right">{r ? <><strong className="font-semibold text-slate-900">{number(r.value, 0)}</strong><p className="text-[10px] text-slate-400">{r.label}</p></> : "—"}</td>
            <td className="whitespace-nowrap px-3 py-2 text-right">{r && m?.spend ? money(m.spend / r.value) : "—"}</td>
            <td className="whitespace-nowrap px-3 py-2 text-right font-medium text-slate-900">{m ? money(m.spend) : "—"}</td>
            <td className="whitespace-nowrap px-3 py-2 text-right">{m ? number(m.impressions) : "—"}</td>
            <td className="whitespace-nowrap px-3 py-2 text-right">{m ? number(m.clicks) : "—"}</td>
            <MoreMetrics m={m} money={money}/>
          </tr>; })}</tbody>
          <tfoot className="sticky bottom-0 z-[3] border-t border-slate-200 bg-white font-medium"><tr><td className="px-3 py-2" colSpan={7}><span className="sticky left-3">Resultados de {rows.length} campanha(s)</span></td><td className="px-3 py-2 text-right">{money(t?.spend)}</td><td className="px-3 py-2 text-right">{number(t?.impressions)}</td><td className="px-3 py-2 text-right">{number(t?.clicks)}</td><MoreMetrics m={t ?? null} money={money}/></tr></tfoot>
        </table></div>}
      </section>}
      <div>
        <Panel title="Investimento por dia" eyebrow="Meta Insights">
          {!report.dailyAvailable ? <p className="text-sm text-amber-800">Evolução indisponível nesta consulta.</p> : !report.daily.length ? <p className="text-sm text-slate-500">Sem dados diários no período selecionado.</p> : <div className="flex h-32 items-end gap-1 overflow-x-auto" aria-label="Investimento diário">
            {report.daily.map(d => <div key={d.date} className="flex h-full min-w-4 flex-1 flex-col justify-end" title={`${date(d.date)}: ${money(d.spend)} · ${d.clicks} cliques`}><div className="min-h-1 rounded-t bg-gradient-to-t from-blue-600 to-sky-400" style={{ height: `${Math.max(2, d.spend / maxSpend * 85)}%` }}/><span className="mt-1 truncate text-[9px] text-slate-500">{d.date.slice(8)}</span></div>)}
          </div>}
        </Panel>
      </div>
      <p className="text-[11px] leading-4 text-slate-500">Meta Insights usa a atribuição da conta e a data da conversão. Leads do CRM vêm dos formulários da Página {report.pageId || "não selecionada"}, incluindo testes, e não entram no custo por lead.{admin ? ` Ads MCP: ${report.mcpAuthorized ? "autorizado" : "requer autorização"}.` : ""} CRM: {number(report.crm?.imported)} importados, {number(report.crm?.failed)} falhas.</p>
    </>}
    {tab === "agent" && <section aria-label="Criar campanha com IA" className="scroll-mt-20 rounded-xl border border-blue-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2"><h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Sparkles size={16} className="text-blue-600"/>Criar campanha com IA</h2></div>
      {report && report.connectedAccountId !== report.selectedAccountId ? <OtherAccountNotice report={report} companyId={companyId} onBack={() => { setAccount(report.connectedAccountId); refresh({ account: report.connectedAccountId }); }} onSwitched={() => refresh()}/>
        : report ? <MetaManagerCampaign key={companyId + ":" + report.selectedAccountId} companyId={companyId} admin={admin} manager={report.manager} currency={report.account.currency} pixelProblem={report.pixel?.websiteProblem} onOpenPixel={() => openMode("measurement")}/> : <p className="text-sm text-slate-500">Carregando a conta…</p>}
    </section>}
    {tab === "assisted" && <section aria-label="Campanha assistida" className="scroll-mt-20 rounded-xl border border-blue-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2"><h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><MessagesSquare size={16} className="text-blue-600"/>Campanha assistida</h2></div>
      {report && report.connectedAccountId !== report.selectedAccountId ? <OtherAccountNotice report={report} companyId={companyId} onBack={() => { setAccount(report.connectedAccountId); refresh({ account: report.connectedAccountId }); }} onSwitched={() => refresh()}/>
        : report ? <MetaAssistedCampaign key={companyId + ":" + report.selectedAccountId + ":" + (assistedStart ?? "")} companyId={companyId} manager={report.manager} currency={report.account.currency} pixelProblem={report.pixel?.websiteProblem} initialDestination={assistedStart ?? undefined} onOpenPixel={() => openMode("measurement")}/> : <p className="text-sm text-slate-500">Carregando a conta…</p>}
    </section>}
    {tab === "manual" && (report && report.connectedAccountId === report.selectedAccountId ? <div><MetaAdBuilder key={companyId+":"+report.selectedAccountId+":"+(preset?.id ?? "")} companyId={companyId} currency={report.account.currency} pixelProblem={report.pixel?.websiteProblem} onOpenPixel={() => openMode("measurement")} preset={preset}/></div> : report ? <div className="rounded-xl border border-slate-200 bg-white p-4"><OtherAccountNotice report={report} companyId={companyId} onBack={() => { setAccount(report.connectedAccountId); refresh({ account: report.connectedAccountId }); }} onSwitched={() => refresh()}/></div> : <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Carregando a conta…</p>)}
    {tab === "measurement" && <><MetaPixelPanel companyId={companyId}/><MetaPixelQuality companyId={companyId}/><MetaPixelEvents companyId={companyId}/></>}
    {tab === "results" && <MetaLeadResults companyId={companyId}/>}
    {tab === "audiences" && <MetaAudiencesPanel companyId={companyId}/>}
    {tab === "niche" && <MetaNichePanel companyId={companyId}/>}
    {tab === "alerts" && <MetaAlertsPanel companyId={companyId}/>}
    {tab === "payment" && <MetaPaymentPanel companyId={companyId}/>}
    {tab === "catalog" && <MetaCatalogAds companyId={companyId}/>}
    {tab === "templates" && <MetaCampaignTemplates companyId={companyId} activity={report?.manager?.activity ?? null} activityLabel={report?.manager?.activityLabel ?? null} onUse={t => { setPreset(t); openMode("manual"); }}/>}
    {tab === "leads" && <MetaFormTemplates companyId={companyId} onUse={t => { setPreset(t); openMode("manual"); }}/>}
    {tab === "leads" && <MetaLeadFirstMessage companyId={companyId}/>}
    {tab === "leads" && <MetaAdsLeadsPanel companyId={companyId} admin={admin} onCreate={() => { setAssistedStart("LEAD_FORM"); openMode("assisted"); }}/>}
    {control && <CampaignControlDialog request={control} companyId={companyId} onClose={() => setControl(null)} onDone={message => { setControl(null); setControlNotice(message); refresh(); }}/>}
  </div>;
}
type MetaAdsTab = "campaigns" | "results" | "agent" | "templates" | "assisted" | "manual" | "catalog" | "audiences" | "measurement" | "leads" | "niche" | "alerts" | "payment";
type SortKey = "name" | "budget" | "results" | "cost" | "spend" | "impressions" | "clicks" | "ctr" | "cpc" | "cpm" | "conversations" | "leads" | "cpl" | "purchases" | "purchaseValue" | "roas";
type CampaignRow = MetaAdsAnalytics["campaignList"][number];
function result(c: CampaignRow) {
  const m = c.metrics; if (!m) return null;
  if (m.leads) return { value: m.leads, label: "Leads" };
  if (m.conversations) return { value: m.conversations, label: "Conversas" };
  if (m.purchases) return { value: m.purchases, label: "Compras" };
  return null;
}
/** Columns after "Cliques", the same in each row and in the totals. */
function MoreMetrics({ m, money }: { m: CampaignRow["metrics"] | MetaAdsAnalytics["totals"]; money: (n: number | null | undefined) => string }) {
  const cells = [m?.ctr != null ? `${number(m.ctr, 2)}%` : "—", money(m?.cpc), money(m?.cpm), m ? number(m.conversations ?? 0) : "—", m ? number(m.leads) : "—", money(m?.cpl), m ? number(m.purchases) : "—", m?.purchaseValue ? money(m.purchaseValue) : "—", m?.roas ? `${number(m.roas, 2)}×` : "—"];
  return cells.map((cell, i) => <td key={i} className="whitespace-nowrap px-3 py-2 text-right">{cell}</td>);
}
function sortValue(c: CampaignRow, key: SortKey): number | string {
  const m = c.metrics, r = result(c);
  if (key === "name") return c.name.toLowerCase();
  if (key === "budget") return c.dailyBudget ?? c.lifetimeBudget ?? -1;
  if (key === "results") return r?.value ?? -1;
  if (key === "cost") return r && m?.spend ? m.spend / r.value : Number.MAX_SAFE_INTEGER;
  return m?.[key] ?? -1;
}
const objectives: Record<string, string> = { OUTCOME_LEADS: "Leads", OUTCOME_SALES: "Vendas", OUTCOME_ENGAGEMENT: "Engajamento", OUTCOME_TRAFFIC: "Tráfego", OUTCOME_AWARENESS: "Reconhecimento", OUTCOME_APP_PROMOTION: "App", MESSAGES: "Mensagens", LEAD_GENERATION: "Leads", CONVERSIONS: "Conversões", LINK_CLICKS: "Tráfego" };
const objective = (o: string | null) => o ? objectives[o] ?? o.toLowerCase().replace(/_/g, " ") : "—";
function StatusPill({ status }: { status: string | null }) {
  const map: Record<string, [string, string]> = { ACTIVE: ["Ativa", "bg-emerald-500"], PAUSED: ["Desativada", "bg-slate-300"], CAMPAIGN_PAUSED: ["Desativada", "bg-slate-300"], ARCHIVED: ["Arquivada", "bg-slate-300"], DELETED: ["Excluída", "bg-slate-300"], IN_PROCESS: ["Em análise", "bg-sky-400"], WITH_ISSUES: ["Com problemas", "bg-rose-500"], PENDING_REVIEW: ["Em revisão", "bg-amber-400"], DISAPPROVED: ["Reprovada", "bg-rose-500"] };
  const [label, dot] = status ? map[status] ?? [status.toLowerCase().replace(/_/g, " "), "bg-slate-300"] : ["—", "bg-slate-200"];
  return <span className="inline-flex items-center gap-1.5 text-slate-700"><span className={`size-2 rounded-full ${dot}`}/>{label}</span>;
}
const kpiTones = { teal: "bg-teal-50 text-teal-600", sky: "bg-sky-50 text-sky-600", blue: "bg-blue-50 text-blue-600", violet: "bg-violet-50 text-violet-600", indigo: "bg-indigo-50 text-indigo-600", amber: "bg-amber-50 text-amber-600" } as const;
function Kpi({ tone, icon: Icon, label, value, hint }: { tone: keyof typeof kpiTones; icon: typeof Eye; label: string; value: string; hint: string }) {
  return <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm">
    <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${kpiTones[tone]}`}><Icon size={15}/></span>
    <div className="min-w-0"><p className="truncate text-[11px] text-slate-500">{label}</p><p className="truncate text-base font-semibold leading-5 text-slate-900">{value}</p><p className="truncate text-[10px] text-slate-400">{hint}</p></div>
  </div>;
}

/** Shown in the creation tabs when the selector points to a report-only account. */
function OtherAccountNotice({ report, companyId, onBack, onSwitched }: { report: MetaAdsAnalytics; companyId?: string; onBack: () => void; onSwitched: () => void }) {
  const [confirming, setConfirming] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const label = (id: string) => report.accounts.find(a => a.id === id)?.label ?? id;
  async function switchAccount() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/dashboard/integrations/oauth/select", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(companyId ? { companyId } : {}), providerId: "meta-ads", selection: { adAccountId: report.selectedAccountId, pageId: report.pageId || "", instagramBusinessId: report.instagramBusinessId || "" } }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível trocar a conta.");
      onSwitched();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível trocar a conta."); setBusy(false); }
  }
  return <div className="space-y-3 text-sm text-slate-700">
    <p><strong>{label(report.selectedAccountId)}</strong> está aberta só para ver relatórios. As campanhas desta empresa são criadas na conta <strong>{label(report.connectedAccountId)}</strong>.</p>
    {!confirming ? <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50" onClick={onBack}>Voltar para a conta que cria campanhas</button>
      <button type="button" className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700" onClick={() => setConfirming(true)}>Usar esta conta para criar campanhas</button>
    </div> : <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
      <p>A partir de agora, a criação com IA, a campanha assistida e a criação manual vão usar <strong>{label(report.selectedAccountId)}</strong>. O Pixel da conta anterior para de medir até você escolher um Pixel desta conta em Medição e pixel. Nenhuma campanha é criada, ligada ou apagada. A troca fica registrada com o seu usuário.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={busy} className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white disabled:opacity-50" onClick={switchAccount}>{busy ? "Trocando…" : "Confirmar troca"}</button>
        <button type="button" disabled={busy} className="rounded-lg border border-amber-300 px-3 py-1.5" onClick={() => setConfirming(false)}>Cancelar</button>
      </div>
    </div>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
  </div>;
}

/** The account that creates campaigns stopped working: offers the working accounts already authorized, confirmed by the person. */
function WorkingAccountChoice({ health, report, companyId, onSwitched }: { health: NonNullable<MetaAdsAnalytics["accountHealth"]>; report: MetaAdsAnalytics; companyId?: string; onSwitched: () => void }) {
  const [choice, setChoice] = useState(health.alternatives[0]?.id ?? ""), [confirming, setConfirming] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const picked = health.alternatives.find(a => a.id === choice);
  async function confirm() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/dashboard/integrations/oauth/select", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(companyId ? { companyId } : {}), providerId: "meta-ads", selection: { adAccountId: choice, pageId: report.pageId || "", instagramBusinessId: report.instagramBusinessId || "" } }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível trocar a conta.");
      onSwitched();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível trocar a conta."); setBusy(false); }
  }
  if (!health.alternatives.length) return <p className="mt-1 text-xs font-medium text-red-900">Verificamos automaticamente: {health.problem}. Se você já tem uma conta em reais, reconecte a Meta em Contas conectadas e marque essa conta. O painel passa a usá-la sozinho.</p>;
  return <div className="mt-2 rounded-lg border border-red-200 bg-white p-2 text-xs text-slate-700">
    <p className="font-semibold text-red-900">Verificamos automaticamente: {health.problem}. Estas contas já autorizadas funcionam em reais:</p>
    <div className="mt-1.5 flex flex-wrap items-center gap-2">
      <select aria-label="Conta em reais para criar campanhas" value={choice} onChange={e => { setChoice(e.target.value); setConfirming(false); }} className="rounded-lg border border-slate-200 px-2 py-1">
        {health.alternatives.map(a => <option key={a.id} value={a.id}>{a.label}{a.business ? ` · portfólio ${a.business}` : ""} · {a.id.replace("act_", "")}</option>)}
      </select>
      {!confirming ? <button type="button" className="rounded-lg bg-blue-600 px-3 py-1 font-semibold text-white hover:bg-blue-700" onClick={() => setConfirming(true)}>Usar esta conta para criar campanhas</button>
        : <><span>Campanhas novas vão para <strong>{picked?.label}</strong>{picked?.business ? <> (portfólio {picked.business})</> : null}. Nada é apagado ou pausado.</span>
          <button type="button" disabled={busy} className="rounded-lg bg-blue-600 px-3 py-1 font-semibold text-white disabled:opacity-50" onClick={confirm}>{busy ? "Trocando…" : "Confirmar troca"}</button>
          <button type="button" disabled={busy} className="rounded-lg border border-slate-200 px-3 py-1" onClick={() => setConfirming(false)}>Cancelar</button></>}
    </div>
    {error && <p role="alert" className="mt-1 text-red-700">{error}</p>}
  </div>;
}
