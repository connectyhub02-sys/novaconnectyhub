"use client";

import { useState, useEffect, useCallback, useRef, type FormEvent } from "react";
import { Bell, Coins, RefreshCw } from "lucide-react";
import { accountInput, AccountCard, Chip, Empty, Notice, type ChipTone } from "./account-kit";
import { formatPreciseCredits } from "./credit-explainer";

type Pack = { id: string; name: string; amount: number; credits: number };
type Card = { id: string; created_at: string; brand: string | null; last_digits: string | null };
export type CreditsData = {
  packs: Pack[];
  cards: Card[];
  wallet: { balance_credits: number; reserved_credits: number } | null;
  canAuthorize: boolean;
  alerts: { absolute_low: number | null; absolute_critical: number | null } | null;
  policy: { enabled: boolean; product_id: string; card_method_id: string; threshold_credits: number; monthly_cap_brl: number; agreed_amount_brl: number; agreed_credits: number; authorized_at: string } | null;
  runs: Array<{ id: string; amount_brl: number; credits: number; created_at: string; billing_card_attempts: { state: string } }>;
};
const money = (v: number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const field = accountInput;
const button = "ch-mini ch-mini-primary";
export const billingCardLabel = (card: Card) => `${card.brand?.toUpperCase() ?? "Cartão"} •••• ${card.last_digits ?? "identificação indisponível"}`;

export type CreditsArea = "recarregar" | "automatica" | "avisos";

export function useCredits() {
  const [data, setData] = useState<CreditsData | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const requestVersion = useRef(0);
  const locked = useRef(false);
  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    const response = await fetch("/api/dashboard/credits", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw Error(result.error ?? "Não foi possível carregar os créditos.");
    if (version === requestVersion.current) setData(result);
  }, []);
  useEffect(() => {
    const refresh = () => { void load().catch(error => setNotice(error.message)); };
    refresh();
    window.addEventListener("connectyhub:billing-refresh", refresh);
    window.addEventListener("focus", refresh);
    // Request sequence counter; invalidates pending loads on unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { requestVersion.current++; window.removeEventListener("connectyhub:billing-refresh", refresh); window.removeEventListener("focus", refresh); };
  }, [load]);
  async function save(body: Record<string, unknown>) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/dashboard/credits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      await load(); setEditing(false);
      setNotice(body.action === "alerts" ? "Avisos de saldo salvos." : body.enabled ? "Recarga automática autorizada. Confira o cartão e os limites abaixo." : "Recarga automática desativada.");
      window.dispatchEvent(new Event("connectyhub:billing-refresh"));
    } catch (error) { setNotice(error instanceof Error ? error.message : "Não foi possível salvar. Atualize para conferir a autorização."); }
    finally { locked.current = false; setBusy(false); }
  }
  async function buy(id: string) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/dashboard/meus-produtos/comprar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: id }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      window.location.assign(result.checkoutUrl);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Não foi possível preparar a compra."); locked.current = false; setBusy(false); }
  }
  return { data, notice, busy, editing, setEditing, save, buy };
}

export function CreditsArea({ area, state }: { area: CreditsArea; state: ReturnType<typeof useCredits> }) {
  const { data, notice, busy, editing, setEditing, save, buy } = state;
  const said = notice ? <Notice tone="info">{notice}</Notice> : null;
  if (!data) return said ?? <p role="status" className="text-sm text-slate-500">Carregando…</p>;

  if (area === "recarregar") return <AccountCard title="Comprar créditos de IA" description="Compra avulsa. Os créditos entram no saldo assim que o pagamento é confirmado." icon={Coins} tone="vendas">
    <div className="space-y-4">
      {said}
      {data.packs.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{data.packs.map(pack => <article key={pack.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 p-4 transition hover:border-blue-300">
        <p className="truncate text-xs text-slate-500">{pack.name}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{formatPreciseCredits(pack.credits)}</p>
        <p className="text-xs text-slate-500">créditos</p>
        <div className="mt-4 flex items-center justify-between gap-2"><span className="text-sm font-semibold tabular-nums">{money(pack.amount)}</span><button type="button" disabled={busy} onClick={() => void buy(pack.id)} aria-label={`Comprar ${pack.name}`} className="ch-mini ch-mini-primary">Comprar</button></div>
      </article>)}</div> : <Empty>Não há pacotes à venda neste momento.</Empty>}
      <p className="text-xs leading-5 text-slate-500">Servem para agentes, respostas automáticas, voz e API de IA. Não pagam mensagens do WhatsApp oficial nem mudam o seu plano.</p>
    </div>
  </AccountCard>;

  if (area === "automatica") return <AccountCard title="Recarga automática" description="Compra créditos sozinha quando o saldo fica baixo, dentro do limite que você definir." icon={RefreshCw} tone="tempo" action={<Chip tone={data.policy?.enabled ? "good" : "plain"}>{data.policy?.enabled ? "Ativada" : "Desativada"}</Chip>}>
    {said}
    <TopupSummary data={data} />
    {data.policy?.enabled && data.canAuthorize ? <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy} className="ch-mini" onClick={() => setEditing(value => !value)}>{editing ? "Fechar edição" : "Alterar recarga"}</button><button type="button" disabled={busy} className="ch-mini text-rose-700" onClick={() => void save({ enabled: false })}>Desativar</button></div> : null}
    {!data.canAuthorize ? <p className="mt-3 text-sm text-slate-600">Somente o titular da conta pode autorizar ou alterar a recarga automática.</p>
      : !data.cards.length ? <div className="mt-4"><a className="ch-mini ch-mini-primary" href="/dashboard/planos?aba=pagamento">Adicionar um cartão</a></div>
        : !data.packs.length ? <p className="mt-3 text-sm text-slate-600">Nenhum pacote disponível para uma nova autorização.</p>
          : (!data.policy?.enabled || editing) ? <TopupForm key={`${data.policy?.authorized_at ?? "new"}:${data.cards.map(card => card.id).join()}`} data={data} busy={busy} onSave={save} /> : null}
    {data.runs.length ? <div className="mt-6 border-t border-slate-100 pt-4"><h3 className="text-sm font-semibold">Recargas automáticas recentes</h3><ul className="mt-1 divide-y divide-slate-100">{data.runs.map(run => <li key={run.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
      <span><span className="font-medium">{formatPreciseCredits(Number(run.credits))} créditos</span> <span className="text-slate-500">por {money(run.amount_brl)}</span><span className="block text-xs text-slate-500">{new Date(run.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</span></span>
      <Chip tone={runStates[run.billing_card_attempts?.state]?.tone ?? "info"}>{runStates[run.billing_card_attempts?.state]?.label ?? "Em conferência"}</Chip>
    </li>)}</ul></div> : null}
  </AccountCard>;

  return <AccountCard title="Avisos de saldo no WhatsApp" description="Avisamos em 20%, em 10% e quando o saldo zera. Se preferir, escolha as quantidades." icon={Bell} tone="alerta">
    <div className="space-y-4">
      {said}
      {data.canAuthorize ? <form key={`${data.alerts?.absolute_low}:${data.alerts?.absolute_critical}`} className="grid max-w-2xl gap-4 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); const values = new FormData(event.currentTarget); void save({ action: "alerts", low: values.get("low"), critical: values.get("critical") }); }}>
        <label className="space-y-1.5 text-sm font-medium text-slate-700">Primeiro aviso, em créditos<input name="low" type="number" min={0} step="0.01" defaultValue={data.alerts?.absolute_low ?? ""} placeholder="Automático: 20%" className={field} disabled={busy} /></label>
        <label className="space-y-1.5 text-sm font-medium text-slate-700">Aviso urgente, em créditos<input name="critical" type="number" min={0} step="0.01" defaultValue={data.alerts?.absolute_critical ?? ""} placeholder="Automático: 10%" className={field} disabled={busy} /></label>
        <div><button disabled={busy} className={button}>Salvar avisos</button></div>
      </form> : <p className="text-sm text-slate-600">Somente o titular da conta pode alterar os avisos de saldo.</p>}
      <p className="text-xs leading-5 text-slate-500">Os avisos seguem a sua preferência em <a className="font-medium text-blue-700 underline" href="/dashboard/minha-conta">Minha conta</a>.</p>
    </div>
  </AccountCard>;
}

const runStates: Record<string, { label: string; tone: ChipTone }> = {
  approved: { label: "Aprovada", tone: "good" }, rejected: { label: "Recusada", tone: "bad" }, error: { label: "Falhou", tone: "bad" }, processing: { label: "Processando", tone: "info" },
  pending: { label: "Pendente", tone: "warn" }, unknown: { label: "Em conferência", tone: "info" }, cancelled: { label: "Cancelada", tone: "plain" }, refunded: { label: "Devolvida", tone: "plain" },
};

export function TopupSummary({ data }: { data: CreditsData }) {
  const policy = data.policy;
  if (!policy?.enabled) return <p className="mt-3 text-sm leading-6 text-slate-600">Nenhuma compra automática de créditos está autorizada. Salvar um cartão não ativa a recarga.</p>;
  const card = data.cards.find(item => item.id === policy.card_method_id);
  return <div className="mt-3 rounded-lg bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
    <p className="font-semibold">{card ? billingCardLabel(card) : "Cartão da autorização indisponível — confira os métodos de pagamento"}</p>
    <p>Comprar {formatPreciseCredits(Number(policy.agreed_credits))} créditos por {money(policy.agreed_amount_brl)} quando o saldo chegar a {formatPreciseCredits(Number(policy.threshold_credits))} créditos ou menos.</p>
    <p>Teto de compras: <strong>{money(policy.monthly_cap_brl)} por mês</strong>. A recarga só ocorre dentro desse limite.</p>
    <p className="mt-2 text-xs">Autorização salva em {new Date(policy.authorized_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Permanece ativa ao sair ou atualizar a página; uma recusa do cartão a desativa.</p>
  </div>;
}

function TopupForm({ data, busy, onSave }: { data: CreditsData; busy: boolean; onSave: (body: Record<string, unknown>) => Promise<void> }) {
  const [packId, setPackId] = useState(data.packs.some(pack => pack.id === data.policy?.product_id) ? data.policy!.product_id : data.packs[0].id);
  const pack = data.packs.find(item => item.id === packId)!;
  const [cap, setCap] = useState(String(data.policy?.monthly_cap_brl ?? pack.amount));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const values = new FormData(event.currentTarget);
    void onSave({ enabled: true, product_id: pack.id, amount_brl: pack.amount, credits: pack.credits, card_method_id: values.get("card"), threshold_credits: Number(values.get("threshold")), monthly_cap_brl: Number(values.get("cap")), consent_version: "credit_topup_v1" });
  }
  return <form onSubmit={submit} className="mt-4">
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
      <label className="space-y-2 text-sm">Pacote<select value={packId} onChange={event => { setPackId(event.target.value); const next = data.packs.find(item => item.id === event.target.value)!; setCap(value => String(Math.max(Number(value), next.amount))); }} className={field}>{data.packs.map(item => <option key={item.id} value={item.id}>{item.name} · {money(item.amount)}</option>)}</select></label>
      <label className="space-y-2 text-sm">Cartão para a recarga<select name="card" defaultValue={data.cards.some(card => card.id === data.policy?.card_method_id) ? data.policy!.card_method_id : data.cards[0].id} className={field}>{data.cards.map(card => <option key={card.id} value={card.id}>{billingCardLabel(card)}</option>)}</select></label>
      <label className="space-y-2 text-sm">Recarregar quando o saldo chegar a<input required name="threshold" type="number" min={0} max={pack.credits - 1} defaultValue={data.policy?.threshold_credits ?? 100} className={field} /><span className="text-xs text-slate-500">Quantidade de créditos restantes</span></label>
      <label className="space-y-2 text-sm">Teto de compras por mês (R$)<input required name="cap" type="number" step="0.01" min={pack.amount} max={100000} value={cap} onChange={event => setCap(event.target.value)} className={field} /></label>
      <p className="text-sm leading-6 text-slate-600 md:col-span-2">No máximo uma tentativa por hora, dentro do teto mensal. Pagamentos em conferência impedem uma nova recarga.</p>
      <label className="flex items-start gap-3 text-sm leading-6 md:col-span-2"><input required type="checkbox" className="mt-1 size-5 shrink-0" />Autorizo compras automáticas de {formatPreciseCredits(pack.credits)} créditos por {money(pack.amount)}, no cartão escolhido e dentro do teto mensal informado. A primeira recarga poderá ocorrer após salvar se o saldo já estiver no limite. Posso desativar a qualquer momento. Mudanças de preço exigem nova autorização.</label>
      <button disabled={busy} className={`${button} w-fit`}>{busy ? "Salvando…" : "Autorizar recarga automática"}</button>
    </fieldset>
  </form>;
}
