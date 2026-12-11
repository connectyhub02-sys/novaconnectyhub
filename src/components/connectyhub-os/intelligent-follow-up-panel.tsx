"use client";
import { useEffect, useState } from "react";
import { Panel, NeonBadge } from "./panel-primitives";
import { LeadStatusInteractionPanel } from "./lead-status-interaction";
import { PanelTabs } from "./panel-tabs";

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
  const [results, setResults] = useState<Results | null>(null);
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
      <div hidden={followUpSub !== "configuracao"}>
      <Panel
        title="Follow-up inteligente"
        tone="cyan"
        action={
          <NeonBadge tone={policy?.follow_up_enabled ? "green" : "amber"}>
            {loading
              ? "Carregando"
              : error
                ? "Verificar"
                : policy === null
                  ? "Configuração por agente"
                  : policy.follow_up_enabled
                    ? "Ativo"
                    : "Desativado"}
          </NeonBadge>
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-2 text-sm leading-6 text-slate-600">
            <p className="font-medium text-slate-800">Quem atendeu continua o contato: o follow-up usa o mesmo agente e WhatsApp do atendimento, automaticamente.</p>
            <p>
              Seu agente retoma conversas, recupera compras pendentes e convida
              clientes a voltar. Compras e interesses repetidos ajudam a
              escolher produtos pertinentes e horários com evidências de
              interação, mantendo a personalidade do atendimento.
            </p>
            <p>
              Por exemplo: se o cliente recebeu o Pix e deixou a compra
              pendente, o agente pode perguntar se houve alguma dificuldade.
              Respostas, pagamentos e pausas interrompem a retomada. Um cliente
              que compra o mesmo produto regularmente pode receber uma sugestão
              de recompra; uma visita registrada pode gerar um convite para
              voltar. Sem dados suficientes, a IA espera.
            </p>
            {policy === null && !loading && !error && (
              <p>
                As configurações anteriores de cada agente continuam valendo. Ao
                ativar aqui, a empresa passa a usar o controle central.
              </p>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(policy?.follow_up_enabled)}
            aria-label="Follow-up inteligente para a empresa"
            disabled={loading || saving || Boolean(error)}
            onClick={toggle}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving
              ? "Salvando…"
              : policy?.follow_up_enabled
                ? "Desativar"
                : "Ativar follow-up"}
          </button>
        </div>
        {policy && (
          <section className="mt-4 rounded-lg border border-slate-200 p-3 text-sm">
            <h3 className="font-semibold text-slate-800">
              Horários permitidos · opcional
            </h3>
            <p className="my-2 text-slate-500">
              A IA procura o melhor momento dentro desta janela. Ajuste se sua
              empresa atende à noite. Preferências do lead também são
              respeitadas.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label>
                Início
                <input
                  aria-label="Início da janela de follow-up"
                  type="time"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="ml-2 rounded border p-2"
                />
              </label>
              <label>
                Fim
                <input
                  aria-label="Fim da janela de follow-up"
                  type="time"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className="ml-2 rounded border p-2"
                />
              </label>
              <label>
                Fuso
                <select
                  aria-label="Fuso do follow-up"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="ml-2 rounded border p-2"
                >
                  <option value="America/Sao_Paulo">Brasília</option>
                  <option value="America/Manaus">Manaus</option>
                  <option value="America/Rio_Branco">Rio Branco</option>
                  <option value="America/Noronha">Fernando de Noronha</option>
                </select>
              </label>
              <button
                type="button"
                disabled={saving || loading}
                className="rounded-lg border px-3 py-2"
                onClick={async () => {
                  setSaving(true);
                  setError("");
                  try {
                    const response = await fetch("/api/dashboard/automations", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        companyId,
                        action: "set_window",
                        start,
                        end,
                        timezone,
                      }),
                    });
                    const data = await response.json();
                    if (!response.ok)
                      throw new Error(data.error ?? "Não foi possível salvar.");
                    setPolicy(data.policy);
                  } catch (failure) {
                    setError(
                      failure instanceof Error
                        ? failure.message
                        : "Falha ao salvar.",
                    );
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                Salvar horários
              </button>
            </div>
          </section>
        )}
        {policy && (
          <section className="mt-3 rounded-lg border border-slate-200 p-3 text-sm">
            <h3 className="font-semibold text-slate-800">
              Desconto na última tentativa de pagamento · opcional
            </h3>
            <p className="my-2 text-slate-500">
              Quem pediu Pix ou cartão e não pagou recebe até 3 retomadas. Se você
              definir um desconto, ele é oferecido e aplicado só na terceira, uma vez
              a cada 30 dias por cliente. Vazio: nenhum desconto é oferecido.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label>
                Desconto (%)
                <input
                  aria-label="Desconto na última tentativa de pagamento"
                  type="number"
                  min={1}
                  max={50}
                  step={0.5}
                  placeholder="Sem desconto"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="ml-2 w-32 rounded border p-2"
                />
              </label>
              <button type="button" disabled={saving || loading} className="rounded-lg border px-3 py-2" onClick={() => saveDiscount(discount)}>
                Salvar desconto
              </button>
              {discount && (
                <button type="button" disabled={saving || loading} className="rounded-lg px-3 py-2 text-slate-600 underline" onClick={() => saveDiscount("")}>
                  Remover desconto
                </button>
              )}
            </div>
          </section>
        )}
        {policy && (
          <section className="mt-3 rounded-lg border border-slate-200 p-3 text-sm">
            <h3 className="font-semibold text-slate-800">Presente de aniversário · opcional</h3>
            <p className="my-2 text-slate-500">
              O agente pergunta o aniversário uma vez e manda parabéns no dia. Se você escolher um presente,
              ele é anunciado na mensagem, vale por 7 dias e é aplicado sozinho quando o cliente fechar o pedido.
              Nos favoritos, a IA escolhe os produtos que o cliente mais compra.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label>
                Presente
                <select aria-label="Presente de aniversário" value={giftKind} onChange={(e) => setGiftKind(e.target.value)} className="ml-2 rounded border p-2">
                  <option value="none">Só parabéns</option>
                  <option value="favorites_discount">Desconto nos favoritos do cliente</option>
                  <option value="order_discount">Desconto no pedido</option>
                  <option value="gift_product">Brinde (produto grátis na compra)</option>
                </select>
              </label>
              {giftKind === "favorites_discount" || giftKind === "order_discount" ? (
                <label>
                  Desconto (%)
                  <input aria-label="Desconto de aniversário" type="number" min={1} max={30} step={0.5} value={giftPercent}
                    onChange={(e) => setGiftPercent(e.target.value)} className="ml-2 w-24 rounded border p-2" />
                </label>
              ) : null}
              {giftKind === "gift_product" ? (
                <label>
                  Produto
                  <select aria-label="Produto do brinde" value={giftProductId} onChange={(e) => setGiftProductId(e.target.value)} className="ml-2 max-w-xs rounded border p-2">
                    <option value="">Escolha o brinde</option>
                    {giftProducts.map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}
                  </select>
                </label>
              ) : null}
              <button type="button" disabled={saving || loading} className="rounded-lg border px-3 py-2" onClick={saveGift}>Salvar presente</button>
              {giftNotice ? <span className="text-emerald-700">{giftNotice}</span> : null}
            </div>
          </section>
        )}
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm">
          <div className="max-w-2xl space-y-1 text-slate-600">
            <p className="font-medium text-slate-800">Retornos programados</p>
            <p>
              Chama o cliente de novo na data certa: pelo prazo do produto (ex.: corte a cada 25 dias,
              pizza semanal), pelos retornos que você registra na ficha do lead ou quando o próprio
              cliente pede (&quot;me chama mês que vem&quot;). Funciona mesmo com o follow-up inteligente desligado.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={policy?.returns_enabled !== false}
            aria-label="Retornos programados"
            disabled={loading || saving || Boolean(error)}
            onClick={toggleReturns}
            className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {policy?.returns_enabled === false ? "Ativar retornos" : "Desativar retornos"}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}{" "}
            <button type="button" onClick={refresh} className="underline">
              Tentar novamente
            </button>
          </p>
        )}
        {companyId ? <div className="mt-4"><LeadStatusInteractionPanel companyId={companyId} /></div> : null}
      </Panel>
      </div>
      <div hidden={followUpSub !== "resultados"}>
      <Panel title="Resultados do follow-up" tone="cyan">
        {!results || !results.rows.length ? (
          <p className="text-sm text-slate-500">
            Assim que os follow-ups começarem a sair, aqui aparecem as mensagens enviadas, quem respondeu e as vendas que vieram depois.
          </p>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">
              Últimos {results.days} dias: <strong className="text-slate-900">{brl(results.revenue)}</strong> em {results.sales} venda(s) depois de um follow-up.
            </p>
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
                  · {statusLabels[item.status] ?? item.status}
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
