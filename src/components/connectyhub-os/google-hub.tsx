"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleAccountPicker } from "./google-account-picker";
import { GoogleTagPanel } from "./google-tag-panel";
import { BusinessProfilePanel } from "./business-profile-panel";
import { GoogleServicePanel } from "./google-service-panel";
import { GooglePreparation } from "./google-preparation";
import { GoogleOverview, type HubPlace } from "./google-overview";
import { PanelTabs, readPanelTabParam, writePanelTabParams } from "./panel-tabs";
import { BarChart3, LayoutDashboard, MapPin, Megaphone, PackageSearch, Settings2, Tags } from "lucide-react";
import type { GoogleWebStream } from "@/lib/google/service-discovery";
type HubData = { siteUrl: string; platform: boolean; properties: { id: string; name: string }[]; sites: { siteUrl: string }[]; selection: { propertyId: string; streamId: string; siteUrl: string; customerId: string }; notices: string[]; services: { id: string; label: string; status: string; detail: string; accounts: { id: string; name: string }[] }[] };
type Speed = { categories: { id: string; title: string; score: number | null }[]; audits: { id: string; title: string; value: string }[]; fieldData: string | null; generatedAt: string };
type Catalog = { products: { id: string; title: string; prepared: boolean; issues: string[] }[]; detail: string; limited: boolean };
const box = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:opacity-50";
const field = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
/** A link or the return from Google opens the right part of the screen. */
function initialPlace(): HubPlace {
  const tabs = ["resumo", "negocio", "produtos", "configurar"] as const, parts = ["contas", "medicao", "adsense"] as const;
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  if (hash === "#google-adsense") return { tab: "configurar", part: "adsense" };
  if (hash === "#google-tagmanager" || hash === "#google-preparation") return { tab: "configurar", part: "medicao" };
  if (hash === "#google-merchant") return { tab: "produtos", part: "contas" };
  return { tab: tabs.find(t => t === readPanelTabParam("aba")) ?? "resumo", part: parts.find(p => p === readPanelTabParam("sub")) ?? "contas" };
}
async function read<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...(body !== undefined ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || "Não foi possível concluir a operação."); return d;
}
export function GoogleHub(props: { companyId: string; mode: "admin" | "client" }) {
  return <GoogleHubOperation key={props.companyId} {...props} />;
}
function GoogleHubOperation({ companyId, mode }: { companyId: string; mode: "admin" | "client" }) {
  const base = mode === "admin" ? "/admin" : "/dashboard", api = `/api/dashboard/integrations/google`, query = `?companyId=${encodeURIComponent(companyId)}`;
  const router = useRouter();
  const [data, setData] = useState<HubData | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const [property, setProperty] = useState(""), [stream, setStream] = useState(""), [site, setSite] = useState("");
  const [streams, setStreams] = useState<GoogleWebStream[]>([]), [streamsLoading, setStreamsLoading] = useState(false), [streamError, setStreamError] = useState("");
  const [busy, setBusy] = useState(false), [saved, setSaved] = useState("");
  const [speed, setSpeed] = useState<Speed | null>(null), [speedBusy, setSpeedBusy] = useState(false), [speedError, setSpeedError] = useState("");
  const [catalog, setCatalog] = useState<Catalog | null>(null), [catalogBusy, setCatalogBusy] = useState(false), [catalogError, setCatalogError] = useState("");
  const [catalogPage, setCatalogPage] = useState(0);
  const [tab, setTab] = useState<HubPlace["tab"]>(() => initialPlace().tab), [part, setPart] = useState<HubPlace["part"]>(() => initialPlace().part);
  const go = (place: HubPlace) => { setTab(place.tab); if (place.part) setPart(place.part); setSaved(""); writePanelTabParams({ aba: place.tab === "resumo" ? null : place.tab, sub: place.tab === "configurar" ? place.part ?? part ?? null : null }); };
  const [tagRevision, setTagRevision] = useState(0);
  const [preparationRevision, setPreparationRevision] = useState(0);
  const [importedTag, setImportedTag] = useState<string | null>(null);
  const [importedAds, setImportedAds] = useState<{ adsConversionId: string | null; leadLabel: string | null } | null>(null);
  useEffect(() => {
    let active = true;
    read<HubData>(`${api}/hub${query}`).then(d => { if (active) { setData(d); setProperty(d.selection.propertyId); setStream(d.selection.streamId); setSite(d.selection.siteUrl); } }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, query]);
  useEffect(() => {
    if (!property) return;
    let active = true;
    read<{ streams: GoogleWebStream[] }>(`${api}/hub${query}&propertyId=${encodeURIComponent(property)}`).then(d => { if (active) { setStreams(d.streams); setStream(current => d.streams.some(s => s.id === current) ? current : d.streams.length === 1 ? d.streams[0].id : ""); } }).catch(e => { if (active) setStreamError(e.message); }).finally(() => { if (active) setStreamsLoading(false); });
    return () => { active = false; };
  }, [api, query, property]);
  async function save() {
    setBusy(true); setSaved(""); setError("");
    try { const result = await read<{ stream: GoogleWebStream }>(`${api}/hub${query}`, { action: "analytics", propertyId: property, streamId: stream }); setImportedTag(result.stream.measurementId); setSaved("Propriedade e fluxo do Analytics salvos. O ID do Analytics está disponível no formulário da tag abaixo."); setPreparationRevision(v => v + 1); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  async function saveSearch() {
    setBusy(true); setSaved(""); setError("");
    try { await read(`${api}/hub${query}`, { action: "search", siteUrl: site }); setSaved("Search Console salvo. A configuração do Analytics foi preservada."); setPreparationRevision(v => v + 1); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  async function measure() { setSpeedBusy(true); setSpeedError(""); try { setSpeed(await read<Speed>(`${api}/pagespeed${query}`, {})); } catch (e) { setSpeedError(e instanceof Error ? e.message : "Consulta indisponível."); } finally { setSpeedBusy(false); } }
  async function inspectCatalog() { setCatalogBusy(true); setCatalogError(""); try { setCatalog(await read<Catalog>(`${api}/catalog${query}`)); } catch (e) { setCatalogError(e instanceof Error ? e.message : "Consulta indisponível."); } finally { setCatalogBusy(false); } }
  const notConnected = !loading && !data && /Conecte o Google/i.test(error);
  return <div className="mx-auto max-w-6xl space-y-5 text-[var(--ch-text)]">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold">Central Google</h1><p className="mt-1 text-sm text-[var(--ch-text-muted)]">Como as pessoas encontram e visitam você pelo Google.</p></div>{data && <a href={data.siteUrl} target="_blank" rel="noreferrer" className={button}>Abrir minha página</a>}</header>
    {loading && <p role="status">Consultando o Google…</p>}
    {notConnected ? <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="min-w-0 flex-1"><span className="block font-semibold text-slate-900">O Google ainda não está conectado nesta empresa</span><span className="mt-1 block text-sm text-slate-600">Conecte uma vez para ver Analytics, Search Console, Google Ads e produtos no Google. Conectar não cria anúncios nem gastos.</span></span><a className={button} href={`${api}/connect${query}&returnTo=google_hub`}>Conectar Google</a></section>
      : error && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</p>}
    {!notConnected && !loading && <PanelTabs label="Central Google" value={tab} onChange={value => go({ tab: value })} items={[
      { id: "resumo", label: "Visão geral", icon: LayoutDashboard }, { id: "negocio", label: "Meu negócio no Google", shortLabel: "Meu negócio", icon: MapPin },
      { id: "produtos", label: "Produtos e página", icon: PackageSearch }, { id: "configurar", label: "Configurar", icon: Settings2 }]} />}
    {!notConnected && !loading && tab === "resumo" && data && <GoogleOverview companyId={companyId} base={base} onGo={go} />}
    {(notConnected || tab === "negocio") && !loading && <BusinessProfilePanel companyId={companyId} />}
    {!notConnected && tab === "produtos" && <>{data && <>
      <section className={box}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Velocidade e qualidade da página</h2><p className="mt-1 text-sm text-[var(--ch-text-muted)]">Análise móvel do PageSpeed. Esta nota mede a página, não o desempenho dos anúncios.</p></div><button className={button} disabled={speedBusy} onClick={measure}>{speedBusy ? "Analisando…" : "Analisar página"}</button></div>
        {speedError && <p role="alert" className="mt-3 text-sm text-amber-700">{speedError}</p>}{speed && <><div className="mt-4 grid gap-3 sm:grid-cols-4">{speed.categories.map(c => <div key={c.id} className="rounded-xl border border-[var(--ch-border)] p-3"><p className="text-sm">{c.title}</p><strong className="text-xl">{c.score === null ? "Sem nota" : `${c.score}/100`}</strong></div>)}</div><p className="mt-3 text-xs text-[var(--ch-text-muted)]">Teste de laboratório: {speed.generatedAt}. Experiência real: {speed.fieldData || "dados insuficientes"}.</p><ul className="mt-3 space-y-2 text-sm">{speed.audits.map(a => <li key={a.id}>{a.title}{a.value ? ` — ${a.value}` : ""}</li>)}</ul></>}
      </section>
      <section className={box}><h2 className="font-semibold">Produtos no Google</h2><p className="mt-2 text-sm text-[var(--ch-text-muted)]">Veja o que falta em cada produto antes de enviar ao Google.</p><button className={`${button} mt-3`} onClick={inspectCatalog} disabled={catalogBusy}>{catalogBusy ? "Verificando…" : "Verificar meu catálogo"}</button>
      {catalogError && <p className="mt-3 text-sm text-amber-700">{catalogError}</p>}{catalog && <div className="mt-4 space-y-3 text-sm"><p>{catalog.detail}</p>{catalog.limited && <p>Primeiros 200 registros ativos.</p>}{!catalog.products.length && <p>Nenhum produto público ativo encontrado nesta operação.</p>}<ul className="divide-y divide-slate-100">{catalog.products.slice(catalogPage * 10, catalogPage * 10 + 10).map(p => <li key={p.id} className="py-3"><p className="flex flex-wrap justify-between gap-2"><b className="text-slate-900">{p.title}</b><span className={p.prepared ? "text-emerald-700" : "text-amber-800"}>{p.prepared ? "Pronto" : `${p.issues.length} ${p.issues.length === 1 ? "ajuste" : "ajustes"}`}</span></p>{p.issues.map(i => <p key={i} className="mt-1 text-slate-600">{i}</p>)}</li>)}</ul>{catalog.products.length > 10 && <div className="flex items-center justify-between gap-3"><button className={button} disabled={!catalogPage} onClick={() => setCatalogPage(v => v - 1)}>Anterior</button><span>{catalogPage + 1} de {Math.ceil(catalog.products.length / 10)}</span><button className={button} disabled={(catalogPage + 1) * 10 >= catalog.products.length} onClick={() => setCatalogPage(v => v + 1)}>Próxima</button></div>}</div>}</section>
    </>}
      <GoogleServicePanel key={`${companyId}:merchant`} service="merchant" companyId={companyId} onTrackingChange={() => setTagRevision(value => value + 1)} />
    </>}
    {!notConnected && !loading && tab === "configurar" && <>
      <PanelTabs variant="sub" label="Configurações do Google" value={part ?? "contas"} onChange={value => go({ tab: "configurar", part: value })} items={[{ id: "contas", label: "Contas", icon: BarChart3 }, { id: "medicao", label: "Medição e tags", icon: Tags }, { id: "adsense", label: "AdSense", icon: Megaphone }]} />
      {part === "contas" && <><section className={`${box} flex flex-wrap items-center gap-4`}><div className="min-w-0 flex-1"><h2 className="font-semibold">{data ? "Google conectado" : "Conexão com o Google"}</h2><p className="mt-1 text-sm text-slate-600">Renove a autorização se algum serviço pedir. Isso não cria anúncios nem gastos.</p></div><a className={button} href={`${api}/connect${query}&returnTo=google_hub`}>Revisar autorização</a></section>
      {data && <>{data.notices.map(n => <p key={n} className="text-sm text-amber-800">{n}</p>)}
      <section className={box}><h2 className="font-semibold">Analytics e Search Console</h2><p className="mt-1 text-sm text-[var(--ch-text-muted)]">O Analytics mostra quem visita a página. O Search Console mostra como você aparece na busca do Google.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2"><label className="text-sm">Propriedade do Analytics<select className={field} value={property} onChange={e => { setProperty(e.target.value); setStreams([]); setStream(""); setStreamError(""); setStreamsLoading(Boolean(e.target.value)); }}><option value="">Selecione</option>{data.properties.map(p => <option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}</select></label>
        <label className="text-sm">Fluxo Web<select className={field} value={stream} onChange={e => setStream(e.target.value)} disabled={!property || streamsLoading}><option value="">{streamsLoading ? "Consultando…" : "Selecione"}</option>{streams.map(s => <option key={s.id} value={s.id}>{s.name} · {s.measurementId} · {s.url}</option>)}</select></label>
        <label className="text-sm md:col-span-2">Propriedade do Search Console<select className={field} value={site} onChange={e => setSite(e.target.value)}><option value="">Selecione a propriedade</option>{data.sites.map(s => <option key={s.siteUrl} value={s.siteUrl}>{s.siteUrl}</option>)}</select></label></div>
        {streamError && <p className="mt-2 text-sm text-amber-700">{streamError}</p>}
        <button className={`${button} mt-4`} disabled={busy || streamsLoading || !stream} onClick={save}>{busy ? "Salvando…" : "Salvar e importar ID do Analytics"}</button><button className={`${button} ml-2 mt-4`} disabled={busy || !site} onClick={saveSearch}>Salvar Search Console</button>
        {saved && <p role="status" className="mt-3 text-sm text-emerald-600">{saved}</p>}
      </section>
      <GoogleAccountPicker companyId={companyId} accessible={data.selection.customerId ? [data.selection.customerId] : []} selected={data.selection.customerId || null} onSelected={() => { setImportedAds(null); setPreparationRevision(v => v + 1); }} />
      </>}</>}
      {part === "medicao" && <><GooglePreparation key={`${companyId}:${preparationRevision}`} companyId={companyId} mode={mode} onImport={ids => { setImportedTag(ids.measurementId); setImportedAds({ adsConversionId: ids.adsConversionId, leadLabel: ids.leadLabel }); }} />
      {data && <>
      {data.platform ? <section className={box}><h2 className="font-semibold">Medição do site da ConnectyHub</h2><p className="mt-2 text-sm">O Analytics do site é instalado pela configuração da plataforma. A seleção acima configura os relatórios; as conversões do Google Ads dependem da tag e dos eventos configurados para a conta anunciante.</p></section> : <GoogleTagPanel key={`${companyId}:${tagRevision}`} companyId={companyId} importedMeasurementId={importedTag} importedAds={importedAds} />}
      </>}
      <GoogleServicePanel key={`${companyId}:tagmanager`} service="tagmanager" companyId={companyId} onTrackingChange={() => setTagRevision(value => value + 1)} /></>}
      {part === "adsense" && <GoogleServicePanel key={`${companyId}:adsense`} service="adsense" companyId={companyId} onTrackingChange={() => setTagRevision(value => value + 1)} />}
    </>}
  </div>;
}
