"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { GrowthReadiness } from "@/lib/google/growth-readiness";
import type { PreparedAdsConversion } from "@/lib/google/growth-policy";

export function GooglePreparation({ companyId, mode, onImport }: { companyId: string; mode: "admin" | "client"; onImport: (ids: { measurementId: string | null; adsConversionId: string | null; leadLabel: string | null }) => void }) {
  const endpoint = `/api/dashboard/integrations/google/preparation?companyId=${encodeURIComponent(companyId)}`;
  const base = mode === "admin" ? "/admin" : "/dashboard";
  const [data, setData] = useState<GrowthReadiness | null>(null), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [consent, setConsent] = useState(false);
  const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50";
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d; })
      .then(d => { if (!controller.signal.aborted) setData(d); }).catch(e => { if (!controller.signal.aborted) setError(e.message || "Consulta indisponível."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint]);
  async function refresh() {
    setBusy(true); setError("");
    try { const r = await fetch(endpoint, { cache: "no-store" }), d = await r.json(); if (!r.ok) throw new Error(d.error); setData(d); }
    catch (e) { setError(e instanceof Error ? e.message : "Consulta indisponível."); } finally { setBusy(false); }
  }
  async function prepare() {
    if (!data || !consent) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "prepare_conversion", consent: "secondary-conversion-v1", customerId: data.customerId }) });
      const d = await r.json() as { prepared: PreparedAdsConversion; error?: string; detail: string };
      if (!r.ok) throw new Error(d.error);
      setData({ ...data, prepared: d.prepared }); setNotice(d.detail); setConsent(false);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível preparar a conversão."); } finally { setBusy(false); }
  }
  async function setSignupMeasurement(enabled: boolean) {
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "platform_measurement", consent: "signup-measurement-v1", enabled }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error);
      setNotice(enabled ? "Medição habilitada. Cada pessoa ainda escolhe se autoriza o envio após concluir o cadastro." : "Medição de cadastros desligada.");
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  const stateLabel = { ready: "Conferido", pending: "Etapa pendente", error: "Consulta indisponível", optional: "Opcional" };
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" id="google-preparation">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Preparação e coleta do Google</h2><p className="mt-1 text-sm text-[var(--ch-text-muted)]">Confira autorização, dados recebidos e etapas que ainda dependem de configuração. Cada serviço continua opcional.</p></div><button className={button} disabled={busy || loading} onClick={refresh}>{busy || loading ? "Verificando…" : "Verificar novamente"}</button></div>
    {error && <p role="alert" className="mt-3 text-sm text-amber-700">{error}</p>}
    {mode === "admin" && (!data || data.platformMeasurementEnabled) && <button className={`${button} mt-3`} disabled={busy} onClick={() => setSignupMeasurement(false)}>Desligar medição de cadastros</button>}
    {notice && <p role="status" className="mt-3 text-sm text-emerald-600">{notice}</p>}
    {loading && <p role="status" className="mt-3 text-sm">Consultando Analytics, Search Console e Google Ads…</p>}
    {data && <>
      <div className="mt-4 grid gap-3 md:grid-cols-2">{data.checks.map(c => <div key={c.id} className="rounded-xl border border-[var(--ch-border)] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{c.title}</h3><span className={`text-xs ${c.state === "ready" ? "text-emerald-600" : c.state === "optional" ? "text-blue-600" : "text-amber-700"}`}>{stateLabel[c.state]}</span></div><p className="mt-2 break-words text-sm text-[var(--ch-text-muted)]">{c.detail}</p></div>)}</div>
      <p className="mt-2 text-xs text-[var(--ch-text-muted)]">Última conferência: {new Date(data.checkedAt).toLocaleString("pt-BR")}.</p>
      <div className="mt-4 rounded-xl border border-[var(--ch-border)] p-4">
        <h3 className="font-semibold">Medição de conversões, sem criar campanhas</h3>
        <p className="mt-2 text-sm text-[var(--ch-text-muted)]">{data.platform ? "Prepare a ação de cadastro concluído da ConnectyHub. A medição pode ser habilitada separadamente e cada pessoa escolhe se permite o envio, depois de concluir o cadastro. Apenas a confirmação do cadastro e um identificador de deduplicação são incluídos no evento." : "Prepare a ação de pedido iniciado para sua loja. Ela representa o início do checkout, não uma venda paga. Depois, importe os identificadores e escolha se deseja instalar a medição."} A ação é secundária e não é usada na otimização padrão de lances.</p>
        {data.prepared ? <div className="mt-3 space-y-1 break-words text-sm"><p className="font-medium text-emerald-600">Ação preparada: {data.platform ? "Cadastro concluído" : "Pedido iniciado"}</p><p>ID da tag: {data.prepared.adsConversionId} · Rótulo: {data.prepared.label}</p><p className="text-[var(--ch-text-muted)]">Preparação não confirma coleta ou atribuição.</p></div> : data.canPrepareAds ? <><label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1" />Quero preparar esta ação secundária na conta {data.customerId}, sem instalar tags nem criar campanhas.</label><button className={`${button} mt-3`} disabled={!consent || busy || data.platformMeasurementEnabled} onClick={prepare}>Preparar conversão</button></> : <p className="mt-3 text-sm">Selecione uma conta anunciante ativa com conversões próprias para usar a preparação automática.</p>}
        {data.platform && data.prepared && !data.platformMeasurementEnabled && <button className={`${button} mt-3`} disabled={busy || !data.platformMeasurementAvailable} onClick={() => setSignupMeasurement(true)}>Ativar medição opcional de cadastros</button>}
        {data.platform && !data.platformMeasurementAvailable && <p className="mt-2 text-sm text-amber-700">A assinatura dos eventos precisa ser configurada na plataforma antes da ativação.</p>}
        {!data.platform && (data.measurementId || data.prepared) && <button className={`${button} mt-3`} disabled={busy} onClick={() => { onImport({ measurementId: data.measurementId, adsConversionId: data.prepared?.adsConversionId || null, leadLabel: data.prepared?.label || null }); setNotice("Identificadores disponíveis no formulário da tag. Revise e salve; a instalação continua sendo sua escolha."); }}>Levar identificadores para a tag da loja</button>}
      </div>
      <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium">Se a empresa ainda não tem propriedade no Google</summary><ol className="ml-5 mt-3 list-decimal space-y-2 text-[var(--ch-text-muted)]"><li>Analytics: crie uma propriedade GA4 e um fluxo Web para <span className="break-all">{data.siteUrl}</span>. Volte à seleção abaixo; o sistema consulta e importa o G-.</li><li>Search Console: cadastre a propriedade da página e conclua a verificação de titularidade. Para uma loja cliente, use a propriedade específica da loja; não solicite o controle do domínio de toda a ConnectyHub.</li><li>A autorização atual é de leitura nesses serviços. Criar propriedades, verificar titularidade, enviar sitemaps e vincular Analytics ao Ads exigem etapas adicionais no Google. Conectar a conta não substitui essas etapas.</li></ol><div className="mt-3 flex flex-wrap gap-4 text-blue-600"><a href="https://analytics.google.com/analytics/web/" target="_blank" rel="noreferrer">Configuração no Analytics</a><a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Verificação no Search Console</a></div></details>
      <nav className="mt-4 flex flex-wrap gap-4 text-sm text-blue-600"><Link href={`${base}/analytics`}>Abrir relatórios do Analytics</Link><Link href={`${base}/seo`}>Abrir busca orgânica</Link><Link href={`${base}/trafego/google-ads`}>Abrir dados do Ads</Link></nav>
    </>}
  </section>;
}
