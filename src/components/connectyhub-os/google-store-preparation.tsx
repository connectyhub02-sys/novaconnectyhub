"use client";
import { useCallback, useEffect, useState } from "react";
type Preparation = {
  platform: boolean; consentVersion: string; siteUrl: string;
  available?: boolean; reviewPending?: boolean; provider?: string; email?: string; name?: string;
  managed?: boolean; account?: string | null; stage?: string; disabled?: boolean; notice?: string;
  platformStatus?: { domainReady: boolean };
  ready?: boolean; customerRevenueShare?: number; signup?: string | null; prepared?: boolean; publisher?: string | null;
};
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";
export function GoogleStorePreparation({ service, companyId, onChange }: { service: "merchant" | "adsense"; companyId: string; onChange: () => Promise<void> }) {
  const endpoint = `/api/dashboard/integrations/google/${service === "merchant" ? "merchant-store" : "adsense-platform"}?companyId=${encodeURIComponent(companyId)}`;
  const [data, setData] = useState<Preparation | null>(null), [error, setError] = useState(""), [message, setMessage] = useState(""), [consent, setConsent] = useState(false), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch(endpoint, { cache: "no-store" });
    const result = await response.json(); if (!response.ok) throw new Error(result.error || "Preparação indisponível.");
    return result as Preparation;
  }, [endpoint]);
  useEffect(() => { let active = true; load().then(d => { if (active) setData(d); }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, [load]);
  async function act(action: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, consent: data?.consentVersion }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Preparação indisponível.");
      setMessage(result.message); setConsent(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Preparação indisponível."); }
    finally { await load().then(setData).catch(() => {}); await onChange().catch(() => {}); setBusy(false); }
  }
  return <div className="mt-4 space-y-3 rounded-xl border border-[var(--ch-border)] bg-[var(--ch-surface-2)] p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{service === "merchant" ? "Merchant para lojas ConnectyHub" : "AdSense opcional na sua página"}</h3><button className={button} disabled={busy} onClick={() => { setError(""); load().then(setData).catch(e => setError(e.message)); }}>Atualizar preparação</button></div>
    {error && <p role="alert" className="text-amber-700">{error}</p>}{message && <p role="status" className="text-blue-700">{message}</p>}
    {!data && !error && <p>Consultando preparação…</p>}
    {data && service === "merchant" && <>
      {data.platform ? <>
        <p>Conta multicliente: <strong>{data.provider}</strong>. Ela organiza as lojas; a conta anunciante e a subconta da operação própria continuam separadas.</p>
        <p>{data.platformStatus?.domainReady ? "Domínio confirmado na conta multicliente." : "A reivindicação do domínio na conta multicliente ainda precisa ser confirmada antes de cadastrar lojas."}</p>
        <p>{data.reviewPending ? "Cadastro de lojas aguardando revisão das permissões pelo Google." : data.available ? "Cadastro opcional disponível para gestores das lojas." : "Permissões revisadas; falta liberar o cadastro após a homologação da plataforma."}</p>
        <a href={`https://merchants.google.com/mc/accounts?a=${data.provider}`} className="inline-block text-blue-600 underline" target="_blank" rel="noreferrer">Conferir conta multicliente</a>
      </> : <>
        <p>Crie uma subconta exclusiva para <strong>{data.name}</strong>, gerenciada pela ConnectyHub. O endereço será <span className="break-all">{data.siteUrl}</span>. A fonte de produtos será preparada automaticamente.</p>
        <p>O Google enviará um convite de administrador para <strong>{data.email || "o e-mail confirmado do seu usuário"}</strong>. Você poderá acessar sua subconta no Google e concluir os dados comerciais, termos, frete e devoluções.</p>
        {data.managed && <p>Etapa: {data.stage === "prepared" ? "Subconta, site e fonte preparados" : data.stage === "account_created" ? "Subconta criada; preparação do site e fonte pendente" : "Cadastro iniciado; retome para verificar a confirmação"}. {data.account && `Conta: ${data.account.replace("accounts/", "")}.`}</p>}
        {!data.available && <p className="text-amber-700">{data.reviewPending ? "A liberação para clientes aguarda a revisão das permissões pelo Google." : "A plataforma está concluindo a homologação do cadastro de lojas."}</p>}
        {data.account && !data.managed ? <p>Você já selecionou uma conta própria. A migração para subconta requer revisão da equipe para preservar seu catálogo e acessos; não substituímos essa conta automaticamente.</p> : <>
          <label className="flex items-start gap-2"><input type="checkbox" checked={consent} disabled={!data.available || data.disabled} onChange={e => setConsent(e.target.checked)} />Autorizo a criação e gestão da subconta desta loja pela ConnectyHub e o convite para o e-mail acima. A sincronização dos produtos será uma escolha separada.</label>
          <button className={button} disabled={busy || !consent || !data.available || data.disabled || !data.email} onClick={() => act("prepare")}>{data.managed ? "Retomar preparação da minha loja" : "Criar e preparar minha subconta"}</button>
        </>}
        {data.disabled && <p>Serviço desligado. Reabra a configuração para continuar.</p>}
      </>}
      {data.notice && <p className="text-amber-700">{data.notice}</p>}
      <p>O cadastro não envia produtos nem cria campanhas. A sincronização só começa quando você escolher ativá-la. Desativar o serviço interrompe as operações da integração; a subconta e produtos já publicados permanecem no Google.</p>
    </>}
    {data && service === "adsense" && <>
      <p>AdSense exibe anúncios na página e pode gerar receita para seu titular. A adesão é opcional. <strong>100% da receita AdSense destinada ao editor ficará com o cliente; a ConnectyHub não terá participação.</strong></p>
      <p>Esta etapa prepara apenas a verificação da página. Nenhum código de veiculação de anúncios é carregado.</p>
      {data.platform ? <p>O site da ConnectyHub permanece sem anúncios. {data.ready ? "AdSense for Platforms configurado para a preparação opcional das páginas dos clientes. Veiculação continua sendo uma etapa separada." : "Para oferecer monetização aos clientes, falta o Google habilitar o AdSense for Platforms, fornecer o cadastro específico e confirmar as condições da plataforma."}</p> : !data.ready ? <p className="text-amber-700">A monetização no domínio compartilhado aguarda a habilitação do AdSense for Platforms pelo Google. A conexão de leitura abaixo já permite consultar sua conta, mas não substitui essa aprovação.</p> : <>
        {data.signup && <a href={data.signup} target="_blank" rel="noreferrer" className="inline-block text-blue-600 underline">Cadastrar ou vincular minha conta no AdSense</a>}
        <p>Após o cadastro, autorize a leitura e selecione sua conta abaixo. Leia as <a href="https://support.google.com/adsense/answer/48182?hl=pt-BR" target="_blank" rel="noreferrer" className="text-blue-600 underline">políticas do AdSense</a>. O Google analisa a página e a elegibilidade da conta.</p>
        {data.prepared ? <><p>Verificação preparada para {data.publisher}. Anúncios desligados.</p><button className={button} disabled={busy} onClick={() => act("stop")}>Retirar verificação da página</button></> : <>
          <label className="flex items-start gap-2"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />Quero preparar a verificação da minha página usando o identificador da minha conta AdSense. Isso não ativa anúncios.</label>
          <button className={button} disabled={busy || !consent} onClick={() => act("prepare")}>Preparar verificação da minha página</button>
        </>}
      </>}
    </>}
  </div>;
}
