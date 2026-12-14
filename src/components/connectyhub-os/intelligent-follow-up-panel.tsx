"use client";
import { useEffect, useState } from "react";
import { Panel, NeonBadge } from "./panel-primitives";
import { LeadStatusInteractionPanel } from "./lead-status-interaction";
import { PromotionAnnouncementsCard, type PromotionSuggestionView } from "./promotion-announcements-card";
import { PanelTabs } from "./panel-tabs";
import { CalendarClock, Clock, Gift, MessageCircle, Percent, RefreshCw, Send, ShoppingBag } from "lucide-react";
import { SettingCard, StatCard, StatusChip } from "./ui-kit";
import { cn } from "@/lib/utils";

const inputClass = "h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
const secondaryButton = "inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";

type Policy = {
  follow_up_enabled: boolean;
  window_start: string;
  window_end: string;
  timezone: string;
  returns_enabled?: boolean;
};
type Results = {
  days: number;
  revenue: number;
  sales: number;
  rows: Array<{ kind: string; label: string; sent: number; replied: number; sales: number; revenue: number }>;
};
const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Activity = {
  id: string;
  journey: string;
  status: string;
  scheduled_for: string;
  sent_at: string | null;
  reason: string | null;
  leads?: { display_name: string | null } | null;
};
const statusLabels: Record<string, string> = {
  pending: "Programado",
  processing: "Preparando",
  sending: "Enviando",
  sent: "Aceito pelo WhatsApp",
  skipped: "Cancelado",
  failed: "Falhou",
  uncertain: "Confirmar entrega",
};
const reasonLabels: Record<string, string> = {
  attendance_agent_mismatch: "O envio não corresponde ao agente do atendimento",
  agent_assignment_changed: "A conexão mudou de agente; o remetente original foi preservado",
  disabled_by_company: "Desativado pela empresa",
  next_contact_window: "Aguardando horário permitido",
  lead_replied_after_reference: "O lead respondeu",
  conversation_changed_during_generation: "A conversa foi atualizada",
  order_changed_before_send: "O pedido mudou",
  sales_catalog_order_not_pending: "O pedido não está mais pendente",
  financial_review: "Pagamento em análise",
  disabled: "Automação desativada",
  max_follow_ups_reached: "Limite de retomadas atingido",
  contact_interval: "Intervalo entre contatos",
  unresolved_delivery: "Aguardando confirmação de um envio anterior",
  reference_not_found: "A conversa avançou além desta retomada",
  human_intervention: "Atendimento humano em andamento",
  empty_generation: "Nenhuma abordagem pertinente foi gerada",
  provider_rejected_or_unconfirmed: "O WhatsApp não confirmou o envio",
  lead_active_hour: "Aguardando o horário em que o lead costuma usar o WhatsApp",
  weekly_contact_limit: "Limite de 2 contatos por semana para este lead",
  recovery_discount_unavailable: "O desconto não pôde ser aplicado; a última retomada não foi enviada",
  sent_by_store_push: "O cliente aceitou os avisos da loja e recebeu a mensagem no navegador",
  delivery_confirmation_missing:
    "A confirmação de entrega precisa ser verificada",
};

export function IntelligentFollowUpPanel({ companyId }: { companyId: string }) {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [followUpSub, setFollowUpSub] = useState<"configuracao" | "resultados" | "atividade">("configuracao");
  const [start, setStart] = useState("09:00"),
    [end, setEnd] = useState("20:00"),
    [timezone, setTimezone] = useState("America/Sao_Paulo");
  const [discount, setDiscount] = useState("");
  const [discountOpen, setDiscountOpen] = useState(false);
  const discountOn = discountOpen || Boolean(discount.trim());
  const [results, setResults] = useState<Results | null>(null);
  const [promotions, setPromotions] = useState<PromotionSuggestionView[]>([]);
  const [giftKind, setGiftKind] = useState("none"),
    [giftPercent, setGiftPercent] = useState("10"),
    [giftProductId, setGiftProductId] = useState(""),
    [giftProducts, setGiftProducts] = useState<Array<{ id: string; title: string }>>([]),
    [giftNotice, setGiftNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(
      `/api/dashboard/automations?companyId=${encodeURIComponent(companyId)}`,
      { signal: controller.signal, cache: "no-store" },
    )
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error ?? "Não foi possível carregar.");
        if (!controller.signal.aborted) {
          setPolicy(data.policy);
          if (data.policy) {
            setStart(data.policy.window_start.slice(0, 5));
            setEnd(data.policy.window_end.slice(0, 5));
            setTimezone(data.policy.timezone);
          }
          setActivity(data.activity);
          setResults(data.results ?? null);
          setPromotions(Array.isArray(data.promotions) ? data.promotions : []);
          setDiscount(data.recoveryDiscountPercent == null ? "" : String(data.recoveryDiscountPercent));
          setGiftProducts(data.giftProducts ?? []);
          setGiftKind(data.birthdayGift?.kind ?? "none");
          if (data.birthdayGift?.percent) setGiftPercent(String(data.birthdayGift.percent));
          setGiftProductId(data.birthdayGift?.productId ?? "");
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [companyId, revision]);
  function refresh() {
    setLoading(true);
    setError("");
    setRevision((value) => value + 1);
  }
  async function saveDiscount(value: string) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_recovery_discount", percent: value.trim() ? Number(value.replace(",", ".")) : null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setDiscount(data.recoveryDiscountPercent == null ? "" : String(data.recoveryDiscountPercent));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function saveGift() {
    setSaving(true);
    setError("");
    setGiftNotice("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_birthday_gift", kind: giftKind, percent: giftPercent ? Number(giftPercent.replace(",", ".")) : null, productId: giftProductId || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setGiftNotice("Presente salvo.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function saveWindow() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_window", start, end, timezone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setPolicy(data.policy);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function toggleReturns() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_returns", enabled: policy?.returns_enabled === false }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setPolicy(data.policy);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function toggle() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          action: "set_follow_up",
          enabled: !policy?.follow_up_enabled,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error ?? "Não foi possível salvar.");
      setPolicy(data.policy);
      refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <PanelTabs
        variant="sub"
        label="Partes do follow-up"
        value={followUpSub}
        onChange={setFollowUpSub}
        items={[
          { id: "configuracao", label: "Configuração" },
          { id: "resultados", label: "Resultados" },
          { id: "atividade", label: `Atividade (${activity.length})` },
        ]}
      />
      <div hidden={followUpSub !== "configuracao"} className="space-y-4">
        <SettingCard
          icon={RefreshCw}
          tone="blue"
          title="Follow-up inteligente"
          description="O agente retoma conversas paradas e compras pendentes pelo WhatsApp do atendimento. Para quem aceitou os avisos da loja, visitas sem compra, convites de retorno e novidades também chegam como aviso no navegador. Os dois canais somam no mesmo limite de 2 contatos por semana."
          badge={loading ? <StatusChip tone="idle">Carregando</StatusChip> : error ? <StatusChip tone="warn">Verificar</StatusChip> : policy === null ? <StatusChip tone="idle">Configuração por agente</StatusChip> : null}
          checked={Boolean(policy?.follow_up_enabled)}
          onChange={() => void toggle()}
          disabled={loading || saving || Boolean(error)}
        />
        <div className="-mt-2 px-1 text-sm text-slate-500">
          <div className="font-medium text-blue-700 hover:text-blue-600">Como funciona</div>
          <div className="mt-2 max-w-3xl space-y-2 leading-6">
            <p>Se o cliente recebeu o Pix e deixou a compra pendente, o agente pergunta se houve alguma dificuldade. Quem compra sempre o mesmo produto pode receber uma sugestão de recompra; uma visita registrada pode gerar um convite para voltar.</p>
            <p>Respostas, pagamentos e pausas interrompem a retomada. Sem dados suficientes, a IA espera.</p>
            {policy === null && !loading && !error ? <p>As configurações anteriores de cada agente continuam valendo. Ao ligar aqui, a empresa passa a usar o controle central.</p> : null}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <SettingCard
            icon={CalendarClock}
            tone="indigo"
            title="Retornos programados"
            description="Chama o cliente na data certa: prazo do produto, retorno registrado na ficha ou quando ele pede (“me chama mês que vem”). Funciona mesmo com o follow-up desligado."
            checked={policy?.returns_enabled !== false}
            onChange={() => void toggleReturns()}
            disabled={loading || saving || Boolean(error)}
          />
          {policy ? (
            <SettingCard icon={Clock} tone="slate" title="Horário para enviar" description="A IA escolhe o melhor momento dentro desta janela e respeita a preferência do cliente.">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <input aria-label="Início da janela de follow-up" type="time" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
                até
                <input aria-label="Fim da janela de follow-up" type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
                <select aria-label="Fuso do follow-up" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass}>
                  <option value="America/Sao_Paulo">Brasília</option>
                  <option value="America/Manaus">Manaus</option>
                  <option value="America/Rio_Branco">Rio Branco</option>
                  <option value="America/Noronha">Fernando de Noronha</option>
                </select>
                <button type="button" disabled={saving || loading} className={cn(secondaryButton, "ml-auto")} onClick={() => void saveWindow()}>Salvar horários</button>
              </div>
            </SettingCard>
          ) : null}
          {policy ? (
            <SettingCard
              icon={Percent}
              tone="teal"
              title="Desconto para fechar a compra"
              description="Oferecido só na 3ª retomada de um pagamento pendente, uma vez a cada 30 dias por cliente."
              checked={discountOn}
              onChange={(next) => { setDiscountOpen(next); if (!next && discount) void saveDiscount(""); }}
              disabled={saving || loading}
            >
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <input aria-label="Desconto na última tentativa de pagamento" type="number" min={1} max={50} step={0.5} placeholder="Ex.: 5" value={discount} onChange={(e) => setDiscount(e.target.value)} className={cn(inputClass, "w-24")} />
                %
                <button type="button" disabled={saving || loading || !discount.trim()} className={cn(secondaryButton, "ml-auto")} onClick={() => void saveDiscount(discount)}>Salvar desconto</button>
              </div>
            </SettingCard>
          ) : null}
          {policy ? (
            <SettingCard icon={Gift} tone="amber" title="Presente de aniversário" description="O agente pergunta o aniversário uma vez e manda parabéns no dia. O presente vale por 7 dias e entra sozinho no pedido.">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <select aria-label="Presente de aniversário" value={giftKind} onChange={(e) => setGiftKind(e.target.value)} className={cn(inputClass, "min-w-0 flex-1")}>
                  <option value="none">Só parabéns</option>
                  <option value="favorites_discount">Desconto nos favoritos do cliente</option>
                  <option value="order_discount">Desconto no pedido</option>
                  <option value="gift_product">Brinde (produto grátis na compra)</option>
                </select>
                {giftKind === "favorites_discount" || giftKind === "order_discount" ? (
                  <span className="flex items-center gap-1"><input aria-label="Desconto de aniversário" type="number" min={1} max={30} step={0.5} value={giftPercent} onChange={(e) => setGiftPercent(e.target.value)} className={cn(inputClass, "w-20")} />%</span>
                ) : null}
                {giftKind === "gift_product" ? (
                  <select aria-label="Produto do brinde" value={giftProductId} onChange={(e) => setGiftProductId(e.target.value)} className={cn(inputClass, "min-w-0 max-w-xs")}>
                    <option value="">Escolha o brinde</option>
                    {giftProducts.map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}
                  </select>
                ) : null}
                <button type="button" disabled={saving || loading} className={secondaryButton} onClick={saveGift}>Salvar presente</button>
              </div>
              {giftNotice ? <p className="mt-2 text-sm text-emerald-700">{giftNotice}</p> : null}
            </SettingCard>
          ) : null}
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}{" "}
            <button type="button" onClick={refresh} className="underline">
              Tentar novamente
            </button>
          </p>
        )}
        {companyId ? <PromotionAnnouncementsCard companyId={companyId} promotions={promotions} onUpdated={setPromotions} /> : null}
        {companyId ? <LeadStatusInteractionPanel companyId={companyId} /> : null}
      </div>
      <div hidden={followUpSub !== "resultados"}>
      <Panel title="Resultados do follow-up" tone="cyan">
        {!results || !results.rows.length ? (
          <p className="text-sm text-slate-500">
            Assim que os follow-ups começarem a sair, aqui aparecem as mensagens enviadas, quem respondeu e as vendas que vieram depois.
          </p>
        ) : (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard icon={Send} tone="blue" label="Mensagens enviadas" value={results.rows.reduce((total, row) => total + row.sent, 0)} hint={`últimos ${results.days} dias`} />
              <StatCard icon={MessageCircle} tone="indigo" label="Clientes que responderam" value={results.rows.reduce((total, row) => total + row.replied, 0)} hint="em até 48 h" />
              <StatCard icon={ShoppingBag} tone="teal" label="Vendas depois do follow-up" value={brl(results.revenue)} hint={`${results.sales} venda(s)`} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left">
                <thead className="text-xs uppercase text-slate-500">
                  <tr><th className="py-2">Tipo</th><th>Enviados</th><th>Responderam</th><th>Vendas</th><th>Valor</th></tr>
                </thead>
                <tbody>
                  {results.rows.map((row) => (
                    <tr key={row.kind} className="border-t border-slate-100">
                      <td className="py-2 font-medium text-slate-800">{row.label}</td>
                      <td>{row.sent}</td>
                      <td>{row.replied}{row.sent ? ` (${Math.round((row.replied / row.sent) * 100)}%)` : ""}</td>
                      <td>{row.sales}</td>
                      <td>{brl(row.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">
              Resposta: o cliente escreveu em até 48 h. Venda: pedido pago em até 7 dias depois do último follow-up (o pagamento pendente conta no próprio pedido).
            </p>
          </div>
        )}
      </Panel>
      </div>
      <div hidden={followUpSub !== "atividade"}>
      <Panel
        title="Atividade de relacionamento"
        tone="violet"
        action={
          <NeonBadge tone="violet">
            {activity.length} registros recentes
          </NeonBadge>
        }
      >
        <button
          type="button"
          disabled={loading}
          onClick={() => setRevision((value) => value + 1)}
          className="mb-3 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          Atualizar
        </button>
        {!activity.length && (
          <p className="text-sm text-slate-500">
            {loading
              ? "Carregando atividades…"
              : error
                ? "Atividades indisponíveis."
                : "As próximas retomadas e seus resultados aparecerão aqui."}
          </p>
        )}
        <div className="grid gap-2">
          {activity.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"
            >
              <div>
                <p className="font-medium text-slate-800">
                  {
                    (
                      {
                        recovery: "Recuperação de compra",
                        conversation: "Retomada de conversa",
                        return: "Convite de retorno",
                        recommendation: "Recomendação",
                      } as Record<string, string>
                    )[item.journey]
                  }{" "}
                  · {item.status === "sent" && item.reason === "sent_by_store_push" ? "Enviado como aviso da loja" : statusLabels[item.status] ?? item.status}
                </p>
                <p className="text-xs text-slate-600">
                  {item.leads?.display_name ?? "Contato cadastrado"}
                </p>
                <p className="text-xs text-slate-500">
                  {item.reason
                    ? (reasonLabels[item.reason] ??
                      "Execução registrada para análise.")
                    : "A elegibilidade será verificada antes de enviar."}
                </p>
              </div>
              {item.status === "uncertain" && (
                <button
                  type="button"
                  disabled={saving}
                  className="rounded-lg border px-3 py-2 text-xs"
                  onClick={async () => {
                    setSaving(true);
                    try {
                      const response = await fetch(
                        "/api/dashboard/automations",
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            companyId,
                            action: "close_uncertain",
                            dispatchId: item.id,
                          }),
                        },
                      );
                      if (!response.ok)
                        throw new Error(
                          "Não foi possível encerrar a verificação.",
                        );
                      refresh();
                    } catch (error) {
                      setError(
                        error instanceof Error
                          ? error.message
                          : "Falha ao atualizar.",
                      );
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  Conferi a conversa: encerrar sem reenviar
                </button>
              )}
              <time
                className="text-xs text-slate-500"
                dateTime={item.sent_at ?? item.scheduled_for}
              >
                {new Date(item.sent_at ?? item.scheduled_for).toLocaleString(
                  "pt-BR",
                )}
              </time>
            </div>
          ))}
        </div>
      </Panel>
      </div>
    </>
  );
}
