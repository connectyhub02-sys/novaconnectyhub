"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Save,
  Smartphone,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import Link from "next/link";
import { TaskSections } from "./task-sections";
import { PanelTabs } from "./panel-tabs";
import { AgentPhoto } from "./agent-photo";
import { MetaCommentAutomations } from "./meta-comment-automations";
import type { ClientAutomationAgent } from "./client-whatsapp-automation-studio";
import { NeonBadge, PageHeader, Panel } from "./panel-primitives";
import type { ClientCompany } from "@/lib/client-os/companies";
import {
  createDefaultSalesCatalogCommerceSettings,
  type ClientSalesCatalogItem,
  type ClientSalesCatalogSettings,
  type ClientSalesCatalogWhatsappInstance,
  type SalesCatalogAutomationSettings,
  type SalesCatalogOrderBumpSettings,
  type SalesCatalogWhatsAppMessageTemplates,
} from "@/lib/sales-catalog/shared";
import { cn } from "@/lib/utils";
import { IntelligentFollowUpPanel } from "./intelligent-follow-up-panel";

type Notice = {
  tone: "success" | "error";
  message: string;
};

type AutomationsDraft = {
  messageTemplates: SalesCatalogWhatsAppMessageTemplates;
  automationSettings: SalesCatalogAutomationSettings;
  orderBumps: SalesCatalogOrderBumpSettings;
};

type ClientAutomationsCenterProps = {
  agents: ClientAutomationAgent[];
  companies: ClientCompany[];
  initialSettings: ClientSalesCatalogSettings[];
  products: ClientSalesCatalogItem[];
  whatsappInstances: ClientSalesCatalogWhatsappInstance[];
  initialCompanyId: string | null;
};

const messageTemplateFields: Array<{
  key: keyof SalesCatalogWhatsAppMessageTemplates;
  title: string;
  event: string;
  maxLength: number;
}> = [
  { key: "orderSummary", title: "Resumo do pedido", event: "Pedido criado", maxLength: 360 },
  { key: "paymentRequest", title: "Pedido de pagamento", event: "Checkout gerado", maxLength: 360 },
  { key: "paymentConfirmed", title: "Pagamento confirmado", event: "Pagamento aprovado", maxLength: 240 },
  { key: "paymentRejected", title: "Pagamento recusado", event: "Pagamento negado", maxLength: 300 },
  { key: "paymentRefunded", title: "Pagamento estornado", event: "Estorno confirmado", maxLength: 300 },
  { key: "unavailableItem", title: "Item indisponível", event: "Estoque indisponivel", maxLength: 240 },
  { key: "humanHandoff", title: "Transferencia humana", event: "Atendimento humano", maxLength: 240 },
];

const variableChips = ["{cliente}", "{pedido}", "{itens}", "{valor}", "{metodo_pagamento}"];

export function ClientAutomationsCenter({
  agents,
  companies,
  initialSettings,
  whatsappInstances,
  initialCompanyId,
}: ClientAutomationsCenterProps) {
  const [selectedCompanyId, setSelectedCompanyId] = useState(initialCompanyId ?? companies[0]?.id ?? "");
  const [settings, setSettings] = useState(initialSettings);
  const [draft, setDraft] = useState(() => buildDraft(findSettings(initialSettings, initialCompanyId ?? companies[0]?.id ?? null)));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [ordersSub, setOrdersSub] = useState<"envio" | "mensagens">("envio");
  const selectedCompany = companies.find((company) => company.id === selectedCompanyId) ?? null;
  const selectedSettings = findSettings(settings, selectedCompanyId);
  const companyWhatsappInstances = whatsappInstances.filter((instance) => instance.companyId === selectedCompanyId);
  const selectedWhatsapp = companyWhatsappInstances.find((instance) => instance.id === draft.automationSettings.defaultWhatsappInstanceId) ?? null;
  const [companyDrafts, setCompanyDrafts] = useState<Record<string, AutomationsDraft>>({});
  const selectedAgent = agents.find((agent) => agent.id === selectedWhatsapp?.agentId);

  function selectCompany(companyId: string) {
    setCompanyDrafts((current) => ({ ...current, [selectedCompanyId]: draft }));
    setSelectedCompanyId(companyId);
    setDraft(companyDrafts[companyId] ?? buildDraft(findSettings(settings, companyId)));
    setNotice(null);
  }

  function updateMessageTemplate(key: keyof SalesCatalogWhatsAppMessageTemplates, value: string, maxLength: number) {
    setDraft((current) => ({
      ...current,
      messageTemplates: {
        ...current.messageTemplates,
        [key]: value.slice(0, maxLength),
      },
    }));
  }

  function updateAutomationSettings(patch: Partial<SalesCatalogAutomationSettings>) {
    setDraft((current) => ({
      ...current,
      automationSettings: {
        ...current.automationSettings,
        ...patch,
      },
    }));
  }

  async function saveAutomations(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedCompanyId || saving) return;

    setSaving(true);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_automation_settings",
          companyId: selectedCompanyId,
          expectedUpdatedAt: selectedSettings?.updatedAt ?? null,
          messageTemplates: draft.messageTemplates,
          automationSettings: draft.automationSettings,
        }),
      });
      const data = await response.json().catch(() => null) as { settings?: ClientSalesCatalogSettings; error?: string } | null;

      if (!response.ok || !data?.settings) {
        throw new Error(data?.error ?? "Nao foi possivel salvar as automacoes.");
      }

      setSettings((current) => [data.settings!, ...current.filter((item) => item.companyId !== data.settings!.companyId)]);
      setDraft(buildDraft(data.settings));
      setCompanyDrafts((current) => ({ ...current, [data.settings!.companyId]: buildDraft(data.settings!) }));
      setNotice({ tone: "success", message: "Automações salvas." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao salvar automações." });
    } finally {
      setSaving(false);
    }
  }

  const messagePreview = useMemo(() => {
    const template = draft.messageTemplates.paymentConfirmed;
    return renderPreview(template, {
      cliente: "Mariana",
      pedido: "A1B2C3D4",
      itens: "1x Produto principal",
      valor: "R$ 97,00",
      metodo_pagamento: "Pix Mercado Pago",
    });
  }, [draft.messageTemplates.paymentConfirmed]);

  if (!companies.length) {
    return (
      <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
        <PageHeader
          eyebrow="Automações"
          title="Automações"
          description="Cadastre sua empresa antes de configurar mensagens automáticas."
        />
      </div>
    );
  }

  return (
    <div className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-4 sm:p-6">
      <PageHeader
        eyebrow="Automações"
        title="Automações"
        description="Escolha o que você quer automatizar. Cada área mantém seus controles e seu próprio salvamento."

      />

      {notice ? (
        <div
          role="status"
          className={cn(
            "rounded-xl border px-4 py-3 text-sm",
            notice.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700",
          )}
        >
          {notice.message}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700 shadow-sm">
        {companies.length > 1 ? (
          <select aria-label="Empresa das automações" value={selectedCompanyId} disabled={saving} onChange={(event) => selectCompany(event.target.value)} className="max-w-full rounded-lg border border-slate-200 px-2 py-1">
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        ) : <strong>{selectedCompany?.name ?? "Workspace"}</strong>}
        <span className="text-slate-300" aria-hidden="true">·</span>
        <span className="text-xs text-slate-500">Mensagens ao lead: mesmo agente do atendimento</span>
        <span className="text-slate-300" aria-hidden="true">·</span>
        <span className="text-xs text-slate-500">Campanhas e novos contatos: {selectedAgent?.personaName || selectedAgent?.name || "sem agente padrão"}</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><Smartphone className="h-4 w-4" />{selectedWhatsapp?.status === "connected" ? "Conectado" : selectedWhatsapp ? "Verificar conexão" : "Sem WhatsApp padrão"}</span>
      </div>

      <TaskSections label="Objetivos das automações" sections={[
        { id: "relacionamento", title: "Retomar conversas", description: "Follow-up, retornos e recuperação de vendas", content: <>
      <IntelligentFollowUpPanel key={selectedCompanyId} companyId={selectedCompanyId} />

        </> },
        { id: "redes-sociais", title: "Comentários e Direct", description: "Instagram e Facebook", content: <>
      <MetaCommentAutomations key={`meta-${selectedCompanyId}`} companyId={selectedCompanyId} agents={agents} />

        </> },
        { id: "pedidos", title: "Avisos de pedidos", description: "Remetente e mensagens de pagamento", content: <form onSubmit={saveAutomations}>
          <fieldset disabled={saving} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-500">Estas alterações são salvas juntas.</p><button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50"><Save className="size-4" />{saving ? "Salvando…" : "Salvar avisos de pedidos"}</button></div>
      <PanelTabs
        variant="sub"
        label="Partes dos avisos de pedidos"
        value={ordersSub}
        onChange={setOrdersSub}
        items={[
          { id: "envio", label: "Configurações de envio" },
          { id: "mensagens", label: "Mensagens de pedidos" },
        ]}
      />
      <div hidden={ordersSub !== "envio"}>
      <Panel
        title="Configurações de envio"
        tone="cyan"
        action={<NeonBadge tone={draft.automationSettings.paymentStatusNotifications ? "green" : "amber"}>{draft.automationSettings.paymentStatusNotifications ? "Ligados" : "Pausados"}</NeonBadge>}
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <label className="block">
            <FieldLabel>Agente para campanhas e contatos sem atendimento anterior</FieldLabel>
            <span className="flex items-center gap-2">
            {selectedAgent ? <AgentPhoto src={selectedAgent.avatarUrl} name={selectedAgent.name} size="md" /> : null}
            <select
              value={draft.automationSettings.defaultWhatsappInstanceId ?? ""}
              onChange={(event) => {
                const instance = companyWhatsappInstances.find((item) => item.id === event.target.value);
                updateAutomationSettings({
                  defaultWhatsappInstanceId: instance?.id ?? null,
                  defaultAgentId: instance?.agentId ?? null,
                });
              }}
              className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none"
              style={{ borderColor: "var(--ch-border)", color: "var(--ch-text)" }}
            >
              <option value="">Usar somente o WhatsApp da conversa</option>
              {companyWhatsappInstances.map((instance) => (
                <option key={instance.id} value={instance.id}>
                  {agents.find((agent) => agent.id === instance.agentId)?.name ?? "WhatsApp"} · {instance.status === "connected" ? "conectado" : instance.status}
                </option>
              ))}
            </select>
            </span>
          </label>

          <ToggleRow
            checked={draft.automationSettings.paymentStatusNotifications}
            title="Enviar atualizações de pagamento"
            description="Quando o pagamento do pedido for aprovado, o agente envia a confirmação para o cliente."
            onClick={() => updateAutomationSettings({ paymentStatusNotifications: !draft.automationSettings.paymentStatusNotifications })}
          />
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-900">
            <p className="font-semibold">Mesmo agente e WhatsApp do atendimento · sempre ativo</p>
            <p className="mt-1 text-xs leading-5">Follow-ups, avisos de pagamento e lembretes continuam pela origem da conversa ou do pedido. O agente selecionado acima só inicia contatos sem histórico e organiza campanhas. Se a origem estiver indisponível, o sistema não troca de agente automaticamente.</p>
          </div>
        </div>
      </Panel>
      </div>

      <div hidden={ordersSub !== "mensagens"}>
      <Panel
        title="Mensagens de pedidos"
        tone="violet"
        action={<NeonBadge tone="violet">{messageTemplateFields.length} modelos</NeonBadge>}
      >
        <div className="mb-3 flex flex-wrap gap-2">
          {variableChips.map((variable) => (
            <span key={variable} className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 font-mono text-xs font-semibold text-blue-700">
              {variable}
            </span>
          ))}
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {messageTemplateFields.map((field) => (
            <label key={field.key} className="block rounded-xl border border-blue-100 bg-white p-3 shadow-sm shadow-slate-950/5">
              <span className="flex items-center justify-between gap-2">
                <span>
                  <FieldLabel>{field.title}</FieldLabel>
                  <span className="mt-0.5 block text-xs font-medium text-slate-500">{field.event}</span>
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-500">
                  {draft.messageTemplates[field.key].length}/{field.maxLength}
                </span>
              </span>
              <textarea
                value={draft.messageTemplates[field.key]}
                onChange={(event) => updateMessageTemplate(field.key, event.target.value, field.maxLength)}
                className="mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </label>
          ))}
        </div>
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-sm font-semibold text-emerald-800">Prévia: pagamento aprovado</p>
          <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-800">{messagePreview}</p>
        </div>
      </Panel>
      </div>
          </fieldset>
        </form> },
        { id: "agenda", title: "Agenda e lembretes", description: "Horários, compromissos e avisos", content: <Panel title="Uma agenda para todos os canais"><p className="mb-4 text-sm text-slate-600">Configure disponibilidade e lembretes na mesma agenda usada pela loja e pelo atendimento.</p><Link href="/dashboard/agenda" className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white">Abrir agenda</Link></Panel> },
        { id: "ofertas", title: "Ofertas e benefícios", description: "Descontos e regras comerciais", content: <Panel title="Ofertas da sua empresa"><p className="mb-4 text-sm text-slate-600">A oferta é configurada em Vendas. Campanhas de mensagens mantêm sua própria revisão antes de enviar.</p><Link href="/dashboard/campanhas-comerciais" className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white">Abrir ofertas e benefícios</Link><Link href="/dashboard/chat-meta?tab=campaigns" className="ml-3 inline-flex min-h-11 items-center text-sm text-blue-700">Mensagens oficiais</Link></Panel> },
      ]} />
    </div>
  );
}

function ToggleRow({
  checked,
  description,
  onClick,
  title,
}: {
  checked: boolean;
  description: string;
  onClick: () => void;
  title: string;
}) {
  const Icon = checked ? ToggleRight : ToggleLeft;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-20 items-start gap-3 rounded-xl border p-3 text-left transition",
        checked ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white hover:bg-slate-50",
      )}
    >
      <Icon className={cn("mt-0.5 h-6 w-6 shrink-0", checked ? "text-emerald-600" : "text-slate-400")} />
      <span>
        <span className="block text-sm font-semibold text-slate-900">{title}</span>
        <span className="mt-1 block text-sm leading-5 text-slate-500">{description}</span>
      </span>
    </button>
  );
}

function FieldLabel({ children }: { children: string }) {
  return <span className="mb-1.5 block text-sm font-medium text-slate-700">{children}</span>;
}

function buildDraft(settings: ClientSalesCatalogSettings | null): AutomationsDraft {
  const defaults = createDefaultSalesCatalogCommerceSettings();

  return {
    messageTemplates: { ...(settings?.messageTemplates ?? defaults.messageTemplates) },
    automationSettings: { ...(settings?.automationSettings ?? defaults.automationSettings) },
    orderBumps: {
      ...defaults.orderBumps,
      ...(settings?.orderBumps ?? {}),
      items: (settings?.orderBumps.items ?? defaults.orderBumps.items).map((item) => ({ ...item })),
    },
  };
}

function findSettings(settings: ClientSalesCatalogSettings[], companyId: string | null | undefined) {
  return settings.find((item) => item.companyId === companyId) ?? null;
}

function renderPreview(template: string, variables: Record<string, string>) {
  return template.replace(/\{([a-z0-9_]+)\}/gi, (match, key: string) => variables[key.toLowerCase()] ?? match);
}
