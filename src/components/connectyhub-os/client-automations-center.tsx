"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  Save,
  Smartphone,
} from "lucide-react";
import { StatusChip } from "./ui-kit";
import { AutomationSetting as SettingCard } from "./automation-setting";
import { useAutomationMenu } from "./task-sections";
import { PlatformAutomationsCenter } from "./platform-automations-center";
import type { PlatformAutomationsCatalog } from "@/lib/automations/platform-automations";
import { LeadStatusInteractionPanel } from "./lead-status-interaction";
import { FollowUpActivity, FollowUpResults } from "./follow-up-monitor";
import { PanelTabs } from "./panel-tabs";
import { AgentPhoto } from "./agent-photo";
import { SocialAutomationArea } from "./social-automation-area";
import type { ClientAutomationAgent } from "./client-whatsapp-automation-studio";
import { PageHeader } from "./panel-primitives";
import type { ClientCompany } from "@/lib/client-os/companies";
import {
  createDefaultSalesCatalogCommerceSettings,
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
  platform: PlatformAutomationsCatalog | null;
  socialAgents?: ClientAutomationAgent[] | null;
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
  { key: "unavailableItem", title: "Item indisponível", event: "Sem estoque", maxLength: 240 },
  { key: "humanHandoff", title: "Transferência para humano", event: "Atendimento humano", maxLength: 240 },
];

const variableChips = [
  { token: "{cliente}", label: "Nome do cliente" },
  { token: "{pedido}", label: "Número do pedido" },
  { token: "{itens}", label: "Itens" },
  { token: "{valor}", label: "Valor" },
  { token: "{metodo_pagamento}", label: "Forma de pagamento" },
];

export function ClientAutomationsCenter({
  agents,
  companies,
  initialSettings,
  whatsappInstances,
  initialCompanyId, platform, socialAgents,
}: ClientAutomationsCenterProps) {
  const {menu,section} = useAutomationMenu(Boolean(platform));
  const [selectedCompanyId, setSelectedCompanyId] = useState(initialCompanyId ?? companies[0]?.id ?? "");
  const [settings, setSettings] = useState(initialSettings);
  const [draft, setDraft] = useState(() => buildDraft(findSettings(initialSettings, initialCompanyId ?? companies[0]?.id ?? null)));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [ordersSub, setOrdersSub] = useState<"envio" | "mensagens">("envio");
  const [templateKey, setTemplateKey] = useState<keyof SalesCatalogWhatsAppMessageTemplates>("paymentConfirmed");
  const templateRef = useRef<HTMLTextAreaElement>(null);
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

  const selectedTemplate = messageTemplateFields.find((field) => field.key === templateKey) ?? messageTemplateFields[0];
  const messagePreview = useMemo(() => {
    const template = draft.messageTemplates[selectedTemplate.key];
    return renderPreview(template, {
      cliente: "Mariana",
      pedido: "A1B2C3D4",
      itens: "1x Produto principal",
      valor: "R$ 97,00",
      metodo_pagamento: "Pix Mercado Pago",
    });
  }, [draft.messageTemplates, selectedTemplate.key]);

  function insertVariable(token: string) {
    const current = draft.messageTemplates[selectedTemplate.key];
    const at = templateRef.current?.selectionStart ?? current.length;
    updateMessageTemplate(selectedTemplate.key, current.slice(0, at) + token + current.slice(at), selectedTemplate.maxLength);
    requestAnimationFrame(() => {
      templateRef.current?.focus();
      templateRef.current?.setSelectionRange(at + token.length, at + token.length);
    });
  }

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
    <div className="@container mx-auto w-full min-w-0 max-w-[1440px] space-y-4 px-1 py-2 sm:p-4">
      <PageHeader
        title="Automações"
        actions={
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
            {companies.length > 1 ? (
              <select aria-label="Empresa das automações" value={selectedCompanyId} disabled={saving} onChange={(event) => selectCompany(event.target.value)} className="max-w-[16rem] rounded-lg border border-slate-200 px-2 py-1 text-sm">
                {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
              </select>
            ) : <span className="font-medium text-slate-800">{selectedCompany?.name ?? "Empresa"}</span>}
            <StatusChip tone={companyWhatsappInstances.some((instance) => instance.status === "connected") ? "ok" : "warn"}>
              {companyWhatsappInstances.some((instance) => instance.status === "connected") ? "WhatsApp conectado" : "WhatsApp desconectado"}
            </StatusChip>
          </div>
        }
      />

      {notice && section==="pedidos" ? (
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

      <div className="grid min-w-0 gap-4 @4xl:grid-cols-[234px_minmax(0,1fr)]">
        {menu}
        <div className="min-w-0">
          <div hidden={section!=="relacionamento" && section!=="promocoes"}>
            <IntelligentFollowUpPanel key={selectedCompanyId} companyId={selectedCompanyId} promotionsOnly={section==="promocoes"}/>
          </div>
          {section==="status" && <LeadStatusInteractionPanel key={selectedCompanyId} companyId={selectedCompanyId}/>}
          {section==="atividade" && <FollowUpActivity key={selectedCompanyId} companyId={selectedCompanyId}/>}
          {section==="resultados" && <FollowUpResults key={selectedCompanyId} companyId={selectedCompanyId}/>}
          <div hidden={!["comentarios","respostas","direct"].includes(section)}>
            {socialAgents===null ? <p role="alert">Não foi possível consultar os agentes das redes sociais.</p> :
              <SocialAutomationArea key={selectedCompanyId} section={section} companyId={selectedCompanyId} internal={!!platform} agents={socialAgents ?? agents}/>}
          </div>
          {platform && <div hidden={!["fluxos","financeiro","historico"].includes(section)}>
            <PlatformAutomationsCenter catalog={platform} section={section}/>
          </div>}
          <form onSubmit={saveAutomations} hidden={section!=="pedidos"}>
          <fieldset disabled={saving} className="min-w-0 space-y-3">
      <PanelTabs
        variant="sub"
        label="Partes dos avisos de pedidos"
        value={ordersSub}
        onChange={setOrdersSub}
        items={[
          { id: "envio", label: "Envio" },
          { id: "mensagens", label: "Mensagens de pedidos" },
        ]}
      />
      <div hidden={ordersSub !== "envio"} className="rounded-xl border border-slate-200 bg-white">
        <SettingCard
          icon={BadgeCheck}
          tone="teal"
          title="Avisar o cliente sobre o pagamento"
          description="Quando o pagamento do pedido for aprovado, o agente envia a confirmação no WhatsApp da conversa."
          checked={draft.automationSettings.paymentStatusNotifications}
          onChange={(next) => updateAutomationSettings({ paymentStatusNotifications: next })}
        />
        <SettingCard
          icon={Smartphone}
          tone="blue"
          title="WhatsApp para campanhas e contatos novos"
          description="Follow-ups e avisos saem sempre pelo mesmo agente e WhatsApp do atendimento. Este número só inicia contatos sem conversa anterior."
        >
          <span className="flex items-center gap-2">
            {selectedAgent ? <AgentPhoto src={selectedAgent.avatarUrl} name={selectedAgent.name} size="md" /> : null}
            <select
              aria-label="WhatsApp para campanhas e contatos novos"
              value={draft.automationSettings.defaultWhatsappInstanceId ?? ""}
              onChange={(event) => {
                const instance = companyWhatsappInstances.find((item) => item.id === event.target.value);
                updateAutomationSettings({
                  defaultWhatsappInstanceId: instance?.id ?? null,
                  defaultAgentId: instance?.agentId ?? null,
                });
              }}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">Usar somente o WhatsApp da conversa</option>
              {companyWhatsappInstances.map((instance) => (
                <option key={instance.id} value={instance.id}>
                  {agents.find((agent) => agent.id === instance.agentId)?.name ?? "WhatsApp"} · {instance.status === "connected" ? "conectado" : instance.status}
                </option>
              ))}
            </select>
          </span>
        </SettingCard>
      </div>

      <div hidden={ordersSub !== "mensagens"} className="grid gap-4 lg:grid-cols-[230px_minmax(0,1fr)_300px]">
        <div className="space-y-1.5" role="list" aria-label="Modelos de mensagem">
          {messageTemplateFields.map((field) => (
            <button
              key={field.key}
              type="button"
              role="listitem"
              aria-current={selectedTemplate.key === field.key}
              onClick={() => setTemplateKey(field.key)}
              className={cn(
                "w-full rounded-xl border p-3 text-left transition",
                selectedTemplate.key === field.key ? "border-blue-200 bg-blue-50" : "border-slate-200 bg-white hover:bg-slate-50",
              )}
            >
              <span className={cn("block text-sm font-semibold", selectedTemplate.key === field.key ? "text-blue-800" : "text-slate-900")}>{field.title}</span>
              <span className="block text-xs text-slate-500">{field.event}</span>
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-slate-900">{selectedTemplate.title}</p>
            <span className="text-xs tabular-nums text-slate-500">{draft.messageTemplates[selectedTemplate.key].length}/{selectedTemplate.maxLength}</span>
          </div>
          <textarea
            ref={templateRef}
            aria-label={`Mensagem: ${selectedTemplate.title}`}
            value={draft.messageTemplates[selectedTemplate.key]}
            onChange={(event) => updateMessageTemplate(selectedTemplate.key, event.target.value, selectedTemplate.maxLength)}
            className="mt-3 min-h-40 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-6 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
          <p className="mt-3 text-xs font-medium text-slate-500">Inserir informação do pedido</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {variableChips.map((variable) => (
              <button key={variable.token} type="button" onClick={() => insertVariable(variable.token)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800">
                {variable.label}
              </button>
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <button type="submit" disabled={saving} className="inline-flex min-h-10 items-center gap-2 rounded-xl ch-action bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:opacity-50">
              <Save className="h-4 w-4" />
              {saving ? "Salvando..." : "Salvar mensagens"}
            </button>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm" aria-label="Prévia no WhatsApp">
          <div data-connecty-contrast="dark" className="flex items-center gap-2 bg-[#075e54] px-3 py-2.5 text-white">
            <span className="grid size-8 place-items-center rounded-full bg-white/20 text-xs font-bold">M</span>
            <span><span className="block text-sm font-semibold leading-4">Mariana</span><span className="block text-[11px] opacity-80">prévia</span></span>
          </div>
          <div className="min-h-64 bg-[#efeae2] p-3">
            <div className="ml-auto max-w-[88%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-sm leading-5 text-slate-800 shadow-sm">
              <p className="whitespace-pre-line break-words">{messagePreview || "Mensagem vazia"}</p>
              <p className="mt-1 text-right text-[10px] text-slate-500">12:04 ✓✓</p>
            </div>
          </div>
        </div>
      </div>
      <div hidden={ordersSub !== "envio"} className="flex justify-end">
        <button type="submit" disabled={saving} className="inline-flex min-h-10 items-center gap-2 rounded-xl ch-action bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:opacity-50">
          <Save className="h-4 w-4" />
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </div>
          </fieldset>
          </form>
        </div>
      </div>
    </div>
  );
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
