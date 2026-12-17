"use client";
import { DialogFrame } from "@/components/ui/dialog-frame";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity,
  Bot,
  Copy,
  ExternalLink,
  KeyRound,
  LinkIcon,
  MessageCircle,
  Pause,
  Play,
  PlugZap,
  RadioTower,
  RefreshCcw,
  Send,
  ShieldCheck,
  Trash2,
  Webhook,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ClientGatewayState } from "@/lib/connectyhub-api/gateway";
import type { StatusTone } from "@/lib/connectyhub-os-data";
import { cn } from "@/lib/utils";
import { normalizeWhatsappInstanceDisplayName } from "@/lib/whatsapp/instance-display-name";
import { ConnectyShell } from "./connecty-shell";
import { DataTable, NeonBadge, PageHeader, Panel, StatusBadge } from "./panel-primitives";
import { FirstSteps, StatCard, uiPrimaryButton, uiSecondaryButton } from "./ui-kit";

type ClientGatewayInstance = ClientGatewayState["instances"][number];
type ClientGatewayEndpoint = ClientGatewayState["endpoints"][number];
type ClientGatewayDelivery = ClientGatewayState["deliveries"][number];
type ClientGatewayHealthSummary = NonNullable<ClientGatewayState["clients"][number]["health"]>;
type ClientGatewayHealthSignal = NonNullable<ClientGatewayInstance["health"]>;

type Notice = {
  tone: "success" | "warning" | "error";
  message: string;
};

type ActionResponse = {
  ok?: boolean;
  secret?: string;
  endpoint?: {
    url?: string | null;
  } | null;
  result?: {
    deleted?: boolean;
    ok?: boolean;
    providerDeleted?: boolean;
    providerStatus?: number | null;
    statusCode?: number | null;
    error?: string | null;
  };
  error?: {
    message?: string;
  };
};

type TabId = "overview" | "keys" | "webhooks" | "mcp" | "usage";
type ClientGatewayKey = ClientGatewayState["keys"][number];
type GeneratedCredential = {
  token: string;
  url: string;
};

type MigrationCredentialKind = "serverUrl" | "instanceToken";

type MigrationCredentialResponse = {
  ok?: boolean;
  value?: string;
  notice?: Notice;
  error?: {
    message?: string;
  };
};

const PASSKEY_CONNECTION_HELP_TEXT =
  "Esta conta pediu uma verificacao extra por chave de acesso. Esse tipo de verificacao ainda nao pode ser concluido diretamente pelo QR Code do painel.";
const PASSKEY_MIGRATION_EXTENSION_URL =
  "https://chromewebstore.google.com/detail/cdjfbjfolpeenlmanmkoglhhcjfgcbpp";

const tabs: Array<{ id: TabId; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "Visão geral", icon: PlugZap },
  { id: "keys", label: "Chaves", icon: KeyRound },
  { id: "webhooks", label: "Webhooks", icon: Webhook },
  { id: "mcp", label: "MCP (IA)", icon: Bot },
  { id: "usage", label: "Uso", icon: Activity },
];

const webhookEventGroups = [
  {
    title: "Essenciais",
    events: [
      { value: "messages", label: "Mensagens", defaultChecked: true },
      { value: "messages_update", label: "Atualizacoes", defaultChecked: true },
      { value: "connection", label: "Conexao", defaultChecked: true },
    ],
  },
  {
    title: "CRM",
    events: [
      { value: "chats", label: "Conversas" },
      { value: "contacts", label: "Contatos" },
      { value: "history", label: "Historico" },
    ],
  },
  {
    title: "Avancados",
    events: [
      { value: "presence", label: "Presenca" },
      { value: "groups", label: "Grupos" },
      { value: "labels", label: "Etiquetas" },
      { value: "chat_labels", label: "Etiquetas do chat" },
      { value: "newsletter_messages", label: "Newsletters/canais" },
    ],
  },
  {
    title: "Operacao",
    events: [
      { value: "call", label: "Chamadas" },
      { value: "status_posts", label: "Status (stories)" },
      { value: "sender", label: "Campanhas" },
    ],
  },
];

export function ClientApiConsole({
  state,
  canManage,
  isPlatformAdmin = false,
  userAvatarUrl,
  userLabel,
  workspaceName,
  adminOrganization,
  initialKeys=false,
  ownerLabel,
}: {
  initialKeys?: boolean;
  adminOrganization?: string;
  ownerLabel?: string;
  state: ClientGatewayState;
  canManage: boolean;
  isPlatformAdmin?: boolean;
  userAvatarUrl?: string | null;
  userLabel?: string;
  workspaceName?: string;
}) {
  const router = useRouter();
  const endpoint = adminOrganization ? "/api/admin/desenvolvedores/whatsapp?empresa=" + encodeURIComponent(adminOrganization) : "/api/dashboard/connectyhub-api";
  const [activeTab, setActiveTab] = useState<TabId>(initialKeys?"keys":"overview");
  const [running, setRunning] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [generatedApiCredential, setGeneratedApiCredential] = useState<GeneratedCredential | null>(null);
  const [generatedWebhookCredential, setGeneratedWebhookCredential] = useState<GeneratedCredential | null>(null);
  const [migrationInstance, setMigrationInstance] = useState<ClientGatewayInstance | null>(null);
  const [migrationCopying, setMigrationCopying] = useState<MigrationCredentialKind | null>(null);
  const clientsById = useMemo(() => new Map(state.clients.map((client) => [client.id, client])), [state.clients]);
  const activeClient = state.activeClientId ? clientsById.get(state.activeClientId) ?? null : state.clients[0] ?? null;
  const activeHealth = activeClient?.health ?? null;
  const apiInstances = state.instances;

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const action = String(formData.get("action") ?? "");
    const payload: Record<string, unknown> = { action };

    for (const [key, value] of formData.entries()) {
      if (key !== "action" && key !== "events" && typeof value === "string" && value.trim()) {
        payload[key] = value.trim();
      }
    }

    const events = formData.getAll("events").filter((value): value is string => typeof value === "string" && value.trim().length > 0);
    if (events.length > 0) {
      payload.events = events;
    }

    await runAction(action, payload, form);
  }

  async function runAction(action: string, payload: Record<string, unknown> = {}, form?: HTMLFormElement) {
    if (!canManage) {
      setNotice({ tone: "warning", message: "Apenas owner/admin do workspace pode alterar a API." });
      return;
    }

    setRunning(action);
    setNotice(null);
    if (action === "create_key") {
      setGeneratedApiCredential(null);
    }
    if (action === "create_webhook") {
      setGeneratedWebhookCredential(null);
    }

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = (await response.json().catch(() => null)) as ActionResponse | null;

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error?.message ?? "Acao nao concluida.");
      }

      const actionResult = data.result;
      const webhookUrl = action === "create_webhook" ? data.endpoint?.url?.trim() || null : null;
      if (action === "create_key" && data.secret) {
        setGeneratedApiCredential({ token: data.secret, url: state.docs.baseUrl });
      }
      if (action === "create_webhook" && data.secret && webhookUrl) {
        setGeneratedWebhookCredential({ token: data.secret, url: webhookUrl });
      }
      setNotice({
        tone: actionResult?.ok === false || actionResult?.providerDeleted === false ? "warning" : "success",
        message: actionResult?.ok === false
          ? actionResult.error ?? "Teste enviado, mas o endpoint nao confirmou sucesso."
          : actionResult?.providerDeleted === false
            ? "Instancia removida da ConnectyHub, mas a exclusao no provedor ficou pendente."
            : successMessage(action),
      });
      form?.reset();
      router.refresh();
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setRunning(null);
    }
  }

  function confirmDeleteInstance(instance: ClientGatewayInstance) {
    const label = getInstanceDisplayTitle(instance);
    const confirmed = window.confirm(`Excluir a instancia "${label}"?\n\nEla sera removida deste painel e a ConnectyHub tentara excluir imediatamente no provedor WhatsApp.`);

    if (!confirmed) return;

    void runAction(`delete_instance:${instance.id}`, {
      action: "delete_instance",
      instanceId: instance.id,
    });
  }

  function confirmDeleteKey(apiKey: ClientGatewayKey) {
    const confirmed = window.confirm(`Excluir a chave "${apiKey.name}"?\n\nO token deixa de funcionar imediatamente. O historico de uso ja registrado sera mantido sem o vinculo da chave.`);

    if (!confirmed) return;

    void runAction(`delete_key:${apiKey.id}`, {
      action: "delete_key",
      keyId: apiKey.id,
    });
  }

  async function copyMigrationCredential(kind: MigrationCredentialKind) {
    if (!migrationInstance) {
      setNotice({ tone: "warning", message: "Escolha uma instância antes de copiar os dados de migração." });
      return;
    }

    setMigrationCopying(kind);
    setNotice(null);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "copy_migration_credential",
          instanceId: migrationInstance.id,
          credential: kind,
        }),
      });
      const data = (await response.json().catch(() => null)) as MigrationCredentialResponse | null;

      if (!response.ok || !data?.ok || !data.value) {
        throw new Error(data?.error?.message ?? "Nao foi possivel liberar a credencial de migracao.");
      }

      copyText(data.value);
      setNotice(data.notice ?? { tone: "success", message: "Credencial copiada para a área de transferência." });
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Não foi possível copiar a credencial de migração.",
      });
    } finally {
      setMigrationCopying(null);
    }
  }

  return (
    <ConnectyShell
      activeHref={adminOrganization ? "/admin/api-whatsapp" : "/dashboard/api-whatsapp"}
      isPlatformAdmin={isPlatformAdmin}
      mode={adminOrganization ? "admin" : "client"}
      userAvatarUrl={userAvatarUrl}
      userLabel={userLabel}
      workspaceName={workspaceName}
    >
      <div className="@container mx-auto w-full min-w-0 max-w-6xl p-4 sm:p-6">
      <PageHeader
        eyebrow={adminOrganization ? "Administração · API WhatsApp" : "Para desenvolvedores"}
        title={adminOrganization ? workspaceName ?? "Empresa" : "API WhatsApp"}
        description={adminOrganization ? "Titular e empresa · " + ownerLabel : "Envie mensagens do seu sistema pelo WhatsApp."}
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={state.docs.docsUrl} target="_blank" rel="noopener noreferrer" className={uiSecondaryButton}><ExternalLink className="h-4 w-4" />Documentação</a>
            <button type="button" className={uiPrimaryButton} onClick={() => setActiveTab("keys")}><KeyRound className="h-4 w-4" />Criar chave</button>
          </div>
        }
      />

      {adminOrganization && <section className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-800">
        <div className="min-w-0 flex-1 basis-56">
          <strong>{activeClient?.name ?? "Nova integração WhatsApp"}</strong>
          <p>As novas chaves e os webhooks serão vinculados a {workspaceName}. O segredo completo aparece apenas na criação.</p>
          {state.clients.length>1 && <select aria-label="Projeto de destino" className="mt-2 w-full rounded-lg border bg-white p-2" value={activeClient?.id}
            onChange={e=>router.push("/admin/api-whatsapp?empresa="+adminOrganization+"&projeto="+e.target.value)}>
            {state.clients.map(c=><option key={c.id} value={c.id}>{c.name} · {c.status} · {c.id.slice(0,8)}</option>)}
          </select>}
        </div>
        <a href={"/admin/desenvolvedores?empresa="+adminOrganization} className="font-semibold text-blue-800 underline">Outras APIs desta empresa</a>
        <a href="/admin/api-whatsapp" className="font-semibold text-blue-800 underline">Trocar empresa</a>
      </section>}
      {state.warnings.length > 0 && (
        <Panel className="mb-5" title="Avisos">
          <ul className="space-y-2 text-sm leading-6 text-amber-800">
            {state.warnings.slice(0, 5).map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Panel>
      )}

      {notice && (
        <p role={notice.tone === "error" ? "alert" : "status"} className={cn("mb-5 rounded-xl border px-4 py-3 text-sm", notice.tone === "error" ? "border-red-200 bg-red-50 text-red-700" : notice.tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>
          {notice.message}
        </p>
      )}

      {state.summary.activeKeys === 0 ? (
        <div className="mb-5">
          <FirstSteps
            steps={[
              { title: "Crie uma chave", description: "É a senha que o seu sistema usa para chamar a API.", done: false, action: { label: "Criar chave", onClick: () => setActiveTab("keys") } },
              { title: "Conecte um número", description: "Crie uma instância e leia o QR Code no WhatsApp.", done: state.summary.connectedWorkspaceInstances > 0, action: { label: "Ver como", onClick: () => setActiveTab("overview") } },
              { title: "Receba as respostas (opcional)", description: "Cadastre um webhook para receber as mensagens que chegam.", done: state.summary.activeEndpoints > 0, action: { label: "Configurar", onClick: () => setActiveTab("webhooks") } },
            ]}
          />
        </div>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={Send} tone="blue" label="Mensagens no mês" value={state.summary.messagesUsed} hint={`${state.summary.requestsCurrentPeriod} chamadas`} />
            <StatCard icon={Activity} tone={state.traffic.failedRequests24h > 0 ? "amber" : "teal"} label="Entregues (24h)" value={`${state.traffic.successRate24h}%`} hint={`${state.traffic.failedRequests24h} com falha`} />
            <StatCard icon={MessageCircle} tone="indigo" label="Números conectados" value={state.summary.connectedWorkspaceInstances} hint={`de ${state.summary.workspaceInstances} instâncias`} />
            <StatCard icon={RadioTower} tone="slate" label="Tempo de resposta" value={formatLatency(state.traffic.averageLatencyMs)} hint="média 24h" />
          </div>
          {state.traffic.topEndpoints.length > 0 ? <ClientTrafficPanel state={state} /> : null}
        </>
      )}

      <div className="mb-5 flex gap-5 overflow-x-auto border-b border-slate-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              className={cn(
                "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition",
                active ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800",
              )}
              onClick={() => setActiveTab(tab.id)}
              type="button"
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {state.clients.length === 0 && (
        <Panel
          className="mb-5"
          title="API WhatsApp"
        >
          <EmptyCopy title="Cadastro API em preparação" text="Todo workspace ConnectyHub recebe a API automaticamente. Recarregue a tela se este estado persistir." />
        </Panel>
      )}

      {activeTab === "overview" && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
          <div className="space-y-5">
            <Panel title="Cliente API">
              {state.clients.length > 0 ? (
                <DataTable
                  columns={["Cliente", "Status", "Saude", "Plano", "Chaves", "Webhooks", "Criado"]}
                  rows={state.clients.map((client) => [
                    <IdentityCell key="client" icon={PlugZap} title={client.name} subtitle={client.slug ?? client.id} />,
                    <StatusBadge key="status" status={client.status === "active" ? "online" : client.status === "paused" ? "warning" : "idle"} label={client.status === "active" ? "ativo" : client.status === "paused" ? "pausado" : client.status} />,
                    <TextCell key="health" value={healthLabel(client.health?.status)} muted={healthSummaryDetail(client.health)} />,
                    <NeonBadge key="plan" tone="cyan">{client.planCode === "api_starter" || !client.planCode ? "Plano inicial" : client.planCode}</NeonBadge>,
                    <TextCell key="keys" value={String(state.keys.filter((key) => key.clientId === client.id).length)} muted="chaves" />,
                    <TextCell key="hooks" value={String(state.endpoints.filter((endpoint) => endpoint.clientId === client.id).length)} muted="webhooks" />,
                    <TextCell key="created" value={formatDate(client.createdAt)} muted="ativacao" />,
                  ])}
                />
              ) : (
                <EmptyCopy title="Nenhum cliente API" text="Ative a API para este workspace." />
              )}
            </Panel>

            <Panel title="Instâncias da API">
              {state.instances.length > 0 ? (
                <DataTable
                  columns={["WhatsApp", "Status", "Saude", "Numero", "Ultimo sinal", "Acoes"]}
                  rows={state.instances.map((instance) => [
                    <InstanceCell key="instance" instance={instance} />,
                    <StatusBadge key="status" status={instanceTone(instance.status)} label={instance.status} />,
                    <TextCell key="health" value={healthLabel(instance.health?.status)} muted={healthSignalDetail(instance.health)} />,
                    <TextCell key="phone" value={formatPhone(instance.phoneNumber)} muted={instance.providerInstanceId ?? "sem provider id"} />,
                    <TextCell key="sync" value={formatDate(instance.lastMessageAt ?? instance.lastHeartbeatAt ?? instance.updatedAt)} muted="sync" />,
                    <RowActions key="actions">
                      {isPasskeyBlockedInstance(instance) && (
                        <IconButton
                          disabled={!canManage}
                          icon={KeyRound}
                          label="Migrar"
                          onClick={() => setMigrationInstance(instance)}
                          tone="amber"
                        />
                      )}
                      <IconButton
                        disabled={!canManage || running === `delete_instance:${instance.id}`}
                        icon={Trash2}
                        label="Excluir"
                        loading={running === `delete_instance:${instance.id}`}
                        onClick={() => confirmDeleteInstance(instance)}
                        tone="rose"
                      />
                    </RowActions>,
                  ])}
                />
              ) : (
                <EmptyCopy title="Sem instâncias API" text="Instâncias usadas por agentes ficam fora desta página e aparecem apenas na área de agentes." />
              )}
            </Panel>
          </div>

          <div className="space-y-5">
            <DocsPanel baseUrl={state.docs.baseUrl} docsUrl={state.docs.docsUrl} openapiUrl={state.docs.openapiUrl} />
            <Panel title="Resumo de acesso">
              <div className="grid gap-3">
                <InfoTile label="Cliente ativo" value={activeClient?.name ?? "Nao ativado"} />
                <InfoTile label="Instâncias API" value={`${apiInstances.length} liberada(s)`} />
                <InfoTile label="Saúde API" value={`${healthLabel(activeHealth?.status)} - ${healthSummaryDetail(activeHealth)}`} />
                <InfoTile label="Limite mensal" value={formatLimit(state.summary.monthlyMessageLimit)} />
              </div>
            </Panel>
          </div>
        </div>
      )}

      {activeTab === "keys" && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
          <Panel title="Chaves API">
            {state.keys.length > 0 ? (
              <DataTable
                columns={["Chave", "Status", "Escopos", "Ultimo uso", "Acoes"]}
                rows={state.keys.map((key) => [
                  <TextCell key="key" value={key.name} muted={`${key.keyPrefix}...`} />,
                  <StatusBadge key="status" status={key.status === "active" ? "online" : key.status === "paused" ? "warning" : "idle"} label={key.status} />,
                  <TextCell key="scopes" value={`${key.scopes.length} permissoes`} muted={key.scopes.slice(0, 3).join(", ")} />,
                  <TextCell key="used" value={formatDate(key.lastUsedAt ?? key.createdAt)} muted={key.lastUsedAt ? "last used" : "criada"} />,
                  <KeyActions
                    key="actions"
                    apiKey={key}
                    baseUrl={state.docs.baseUrl}
                    canManage={canManage}
                    confirmDeleteKey={confirmDeleteKey}
                    running={running}
                    runAction={runAction}
                  />,
                ])}
              />
            ) : (
              <EmptyCopy title="Nenhuma chave" text="Gere uma chave para conectar sistemas externos na API ConnectyHub." />
            )}
          </Panel>

          <Panel title="Gerar chave">
            <form className="space-y-3" onSubmit={submitForm}>
              <input name="action" type="hidden" value="create_key" />
              {activeClient && <input name="clientId" type="hidden" value={activeClient.id} />}
              <Field label="Nome da chave">
                <input className={inputClassName} name="name" placeholder="Produção" />
              </Field>
              <Field label="Nível da chave">
                <select className={inputClassName} name="level" defaultValue="full">
                  <option value="full">Completa: tudo, inclusive rotas avançadas do WhatsApp</option>
                  <option value="manage">Gestão: números, envio e webhooks</option>
                  <option value="send">Envio: ler e enviar mensagens</option>
                  <option value="read">Leitura: só consultar</option>
                </select>
              </Field>
              <ActionButton disabled={!canManage} loading={running === "create_key"} type="submit">Gerar chave</ActionButton>
            </form>
            {generatedApiCredential && (
              <CredentialGrid
                className="mt-3"
                tokenLabel="Token API"
                tokenValue={generatedApiCredential.token}
                urlLabel="Base URL"
                urlValue={generatedApiCredential.url}
              />
            )}
          </Panel>
        </div>
      )}

      {activeTab === "mcp" && (
        <div className="grid gap-5">
          <McpPanel baseUrl={state.docs.baseUrl} token={generatedApiCredential?.token ?? null} />
        </div>
      )}

      {activeTab === "webhooks" && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
          <Panel title="Webhooks">
            {state.endpoints.length > 0 ? (
              <DataTable
                columns={["Endpoint", "Status", "Saude", "Eventos", "Ultimo sucesso", "Acoes"]}
                rows={state.endpoints.map((endpoint) => [
                  <TextCell key="url" value={endpoint.description ?? endpoint.url} muted={endpoint.url} />,
                  <StatusBadge key="status" status={endpoint.status === "active" ? "online" : endpoint.status === "paused" ? "warning" : "idle"} label={endpoint.status} />,
                  <TextCell key="health" value={healthLabel(endpoint.health?.status)} muted={healthSignalDetail(endpoint.health)} />,
                  <TextCell key="events" value={`${endpoint.events.length} eventos`} muted={endpoint.events.join(", ")} />,
                  <TextCell key="last" value={formatDate(endpoint.lastSuccessAt ?? endpoint.lastFailureAt ?? endpoint.createdAt)} muted={endpoint.lastSuccessAt ? "sucesso" : endpoint.lastFailureAt ? "falha" : "criado"} />,
                  <WebhookActions
                    key="actions"
                    canManage={canManage}
                    endpoint={endpoint}
                    running={running}
                    runAction={runAction}
                  />,
                ])}
              />
            ) : (
              <EmptyCopy title="Nenhum webhook" text="Cadastre um endpoint para receber eventos de mensagens, conexão e contatos." />
            )}
          </Panel>

          <Panel title="Criar webhook">
            <form className="space-y-3" onSubmit={submitForm}>
              <input name="action" type="hidden" value="create_webhook" />
              {activeClient && <input name="clientId" type="hidden" value={activeClient.id} />}
              <Field label="Dominio ou URL publica">
                <input className={inputClassName} name="url" placeholder="meuprojeto.com.br" required />
              </Field>
              <Field label="Descrição">
                <input className={inputClassName} name="description" placeholder="Webhook principal" />
              </Field>
              <WebhookEventPicker />
              <ActionButton disabled={!canManage} loading={running === "create_webhook"} type="submit">Criar webhook</ActionButton>
            </form>
            {generatedWebhookCredential && (
              <CredentialGrid
                className="mt-3"
                tokenLabel="Token webhook"
                tokenValue={generatedWebhookCredential.token}
                urlLabel="URL do webhook"
                urlValue={generatedWebhookCredential.url}
              />
            )}
          </Panel>
        </div>
      )}

      {activeTab === "usage" && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel title="Uso recente">
            {state.usage.length > 0 ? (
              <DataTable
                columns={["Endpoint", "Status", "Unidade", "Latencia", "Quando"]}
                rows={state.usage.map((event) => [
                  <TextCell key="endpoint" value={`${event.method} ${event.endpoint}`} muted={event.requestId ?? event.provider ?? "gateway"} />,
                  <StatusBadge key="status" status={(event.statusCode ?? 500) < 400 ? "online" : "critical"} label={String(event.statusCode ?? "-")} />,
                  <TextCell key="unit" value={event.unitType} muted={String(event.quantity)} />,
                  <TextCell key="latency" value={formatLatency(event.latencyMs)} muted={event.providerStatus ? `provider ${event.providerStatus}` : event.provider ?? "gateway"} />,
                  <TextCell key="date" value={formatDate(event.createdAt)} muted="request" />,
                ])}
              />
            ) : (
              <EmptyCopy title="Sem uso registrado" text="As chamadas feitas em /api/v1 aparecem aqui." />
            )}
          </Panel>

          <Panel title="Entregas webhook">
            {state.deliveries.length > 0 ? (
              <DataTable
                columns={["Evento", "Status", "Tentativas", "Quando", "Acoes"]}
                rows={state.deliveries.map((delivery) => [
                  <TextCell key="event" value={delivery.eventType} muted={delivery.targetUrl} />,
                  <StatusBadge key="status" status={deliveryTone(delivery)} label={delivery.statusCode ? `${delivery.status} ${delivery.statusCode}` : delivery.status} />,
                  <TextCell key="attempts" value={String(delivery.attemptCount)} muted={delivery.errorMessage ?? "tentativas"} />,
                  <TextCell key="date" value={formatDate(delivery.deliveredAt ?? delivery.createdAt)} muted={delivery.deliveredAt ? "entregue" : "criado"} />,
                  <RowActions key="actions">
                    <IconButton
                      disabled={!canManage || delivery.status === "delivered" || running === `retry_delivery:${delivery.id}`}
                      icon={RefreshCcw}
                      label="Reenviar"
                      loading={running === `retry_delivery:${delivery.id}`}
                      onClick={() => runAction(`retry_delivery:${delivery.id}`, { action: "retry_delivery", deliveryId: delivery.id })}
                      tone="cyan"
                    />
                  </RowActions>,
                ])}
              />
            ) : (
              <EmptyCopy title="Sem entregas" text="As entregas dos webhooks aparecem aqui." />
            )}
          </Panel>
        </div>
      )}

      {migrationInstance && (
        <MigrationAssistModal
          instance={migrationInstance}
          loading={migrationCopying}
          onClose={() => setMigrationInstance(null)}
          onCopyCredential={copyMigrationCredential}
        />
      )}
      </div>
    </ConnectyShell>
  );
}

function ClientTrafficPanel({ state }: { state: ClientGatewayState }) {
  const traffic = state.traffic;

  return (
    <Panel className="mb-5" title="Rotas mais usadas (24h)">
      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm text-slate-500">Rotas mais usadas</p>
          <NeonBadge tone="cyan">{traffic.topEndpoints.length} rotas</NeonBadge>
        </div>
        {traffic.topEndpoints.length > 0 ? (
          <DataTable
            columns={["Endpoint", "Requests", "Erros", "Msgs", "Latencia", "Ultimo"]}
            rows={traffic.topEndpoints.map((endpoint) => [
              <TextCell key="endpoint" value={`${endpoint.method} ${endpoint.endpoint}`} muted="24h" />,
              <TextCell key="requests" value={String(endpoint.requests)} muted="requests" />,
              <StatusBadge key="errors" status={endpoint.errors > 0 ? "warning" : "online"} label={String(endpoint.errors)} />,
              <TextCell key="messages" value={String(endpoint.messages)} muted="mensagens" />,
              <TextCell key="latency" value={formatLatency(endpoint.averageLatencyMs)} muted="media" />,
              <TextCell key="last" value={formatDate(endpoint.lastUsedAt)} muted="ultimo uso" />,
            ])}
          />
        ) : (
          <EmptyCopy title="Sem tráfego em 24h" text="As chamadas feitas pela sua chave API aparecem aqui." />
        )}
      </div>
    </Panel>
  );
}

function DocsPanel({ baseUrl, docsUrl, openapiUrl }: { baseUrl: string; docsUrl: string; openapiUrl: string }) {
  const curl = `curl "${baseUrl}/instances" \\
  -H "Authorization: Bearer ch_live_SEU_TOKEN"`;

  return (
    <Panel title="Documentação">
      <div className="space-y-3">
        <InfoTile label="Base URL" value={baseUrl} copyValue={baseUrl} />
        <CodeBlock code={curl} />
        <div className="grid grid-cols-2 gap-2">
          <LinkButton href={docsUrl} icon={ExternalLink} label="Docs" />
          <LinkButton href={openapiUrl} icon={LinkIcon} label="OpenAPI" />
        </div>
      </div>
    </Panel>
  );
}

/** Same API key, used by AI tools (Claude, Cursor, ChatGPT) through the ConnectyHub MCP. */
function McpPanel({ baseUrl, token }: { baseUrl: string; token: string | null }) {
  const mcpUrl = baseUrl.replace(/\/api\/v1\/?$/, "") + "/api/mcp";
  const key = token ?? "SUA_CHAVE_DA_API";
  const config = JSON.stringify({ mcpServers: { connectyhub: { type: "http", url: mcpUrl, headers: { Authorization: `Bearer ${key}` } } } }, null, 2);
  return (
    <Panel title="Usar com IA (MCP)">
      <p className="text-sm leading-6 text-slate-500">
        Conecte o Claude, o Cursor ou outra IA compatível com MCP aos seus números. A IA usa a mesma chave da API:
        gere uma chave na aba Chaves e cole a configuração abaixo na ferramenta.
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <CopyBox label="Endereço do MCP" value={mcpUrl} />
        <div className="rounded-xl p-3" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">Configuração pronta{token ? " (com a chave que você acabou de gerar)" : ""}</p>
            <IconButton icon={Copy} label="Copiar configuração" onClick={() => copyText(config)} tone="cyan" />
          </div>
          <pre className="mt-2 overflow-x-auto whitespace-pre text-xs text-slate-700">{config}</pre>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-sm text-slate-500">
        <li><b className="text-slate-700">O que a IA consegue fazer:</b> listar números, conversas, mensagens, contatos e produtos, conferir os limites do número e enviar texto.</li>
        <li><b className="text-slate-700">Vários números:</b> uma configuração serve para todos os números da empresa; a IA vê a lista e escolhe o número em cada ação.</li>
        <li><b className="text-slate-700">Nível da chave:</b> com uma chave de Leitura a IA só consulta; para enviar mensagens use Envio, Gestão ou Completa.</li>
        <li><b className="text-slate-700">Segurança:</b> trate a chave como senha. Se ela vazar, revogue-a na aba Chaves e gere outra.</li>
      </ul>
    </Panel>
  );
}

function CredentialGrid({
  className,
  tokenLabel,
  tokenValue,
  urlLabel,
  urlValue,
}: {
  className?: string;
  tokenLabel: string;
  tokenValue: string;
  urlLabel: string;
  urlValue: string;
}) {
  return (
    <div className={cn("grid gap-3 lg:grid-cols-2", className)}>
      <CopyBox label={urlLabel} value={urlValue} />
      <CopyBox label={tokenLabel} once value={tokenValue} />
    </div>
  );
}

function MigrationAssistModal({
  instance,
  loading,
  onClose,
  onCopyCredential,
}: {
  instance: ClientGatewayInstance;
  loading: MigrationCredentialKind | null;
  onClose: () => void;
  onCopyCredential: (kind: MigrationCredentialKind) => void;
}) {
  return (
    <DialogFrame onClose={loading ? () => undefined : onClose}
      aria-labelledby="api-passkey-migration-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      role="dialog"
      tabIndex={0}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-[#101827] p-5 text-left shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          aria-label="Fechar migração assistida"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
          onClick={onClose}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-300/10 text-amber-800">
          <KeyRound className="h-6 w-6" />
        </div>

        <h3 id="api-passkey-migration-title" className="mt-4 pr-8 text-lg font-semibold text-white">
          Migração assistida
        </h3>
        <p className="mt-2 text-sm tracking-wider text-emerald-700">
          {getInstanceDisplayTitle(instance)}
        </p>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {PASSKEY_CONNECTION_HELP_TEXT}
        </p>

        <div className="mt-4 grid gap-2 text-sm leading-5 text-slate-500">
          <p>1. Instale a extensão Session Migration Connector.</p>
          <p>2. Entre no WhatsApp Web oficial e conclua a verificação pelo celular.</p>
          <p>3. Na extensão, use os botões abaixo para copiar a Server URL e o Instance Token.</p>
          <p>4. Clique em Migrar sessão e volte aqui para atualizar o status da instância.</p>
        </div>

        <a
          className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-cyan-300/10 px-4 text-sm font-semibold text-slate-700 transition hover:bg-cyan-300/15"
          href={PASSKEY_MIGRATION_EXTENSION_URL}
          rel="noreferrer"
          target="_blank"
        >
          <ExternalLink className="h-4 w-4" />
          Abrir extensão
        </a>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <MigrationCopyButton
            description="URL do servidor"
            disabled={Boolean(loading)}
            label="Copiar Server URL"
            loading={loading === "serverUrl"}
            onClick={() => onCopyCredential("serverUrl")}
          />
          <MigrationCopyButton
            description="Token sensível desta instância"
            disabled={Boolean(loading)}
            label="Copiar Instance Token"
            loading={loading === "instanceToken"}
            onClick={() => onCopyCredential("instanceToken")}
          />
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-300/10 px-3 py-2 text-sm leading-5 text-amber-100/90">
          O token não fica visível no painel. Ele e copiado diretamente para uso na extensão indicada.
        </div>
      </div>
    </DialogFrame>
  );
}

function MigrationCopyButton({
  description,
  disabled,
  label,
  loading,
  onClick,
}: {
  description: string;
  disabled: boolean;
  label: string;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="grid min-h-20 gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3 text-left transition hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-60"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
        {loading ? <RefreshCcw className="h-4 w-4 animate-spin text-slate-700" /> : <Copy className="h-4 w-4 text-slate-700" />}
        {label}
      </span>
      <span className="text-sm leading-4 text-slate-500">{description}</span>
    </button>
  );
}

function CopyBox({ label, once, value }: { label: string; once?: boolean; value: string }) {
  return (
    <div className="rounded-xl p-3" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{label}{once ? " exibido uma unica vez" : ""}</p>
        <IconButton icon={Copy} label="Copiar" onClick={() => copyText(value)} tone="cyan" />
      </div>
      <code className="mt-2 block break-all text-sm text-slate-700">{value}</code>
    </div>
  );
}

function KeyActions({
  apiKey,
  baseUrl,
  canManage,
  confirmDeleteKey,
  running,
  runAction,
}: {
  apiKey: ClientGatewayKey;
  baseUrl: string;
  canManage: boolean;
  confirmDeleteKey: (apiKey: ClientGatewayKey) => void;
  running: string | null;
  runAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
}) {
  const isActive = apiKey.status === "active";
  const nextStatus = isActive ? "revoked" : "active";

  return (
    <RowActions>
      <IconButton
        icon={Copy}
        label="URL"
        onClick={() => copyText(baseUrl)}
        tone="cyan"
      />
      <IconButton
        disabled={!canManage || running === `set_key_status:${apiKey.id}` || running === `revoke_key:${apiKey.id}`}
        icon={isActive ? Pause : Play}
        label={isActive ? "Revogar" : "Ativar"}
        loading={running === `set_key_status:${apiKey.id}` || running === `revoke_key:${apiKey.id}`}
        onClick={() => {
          const action = isActive ? "revoke_key" : "set_key_status";
          void runAction(`${action}:${apiKey.id}`, {
            action,
            keyId: apiKey.id,
            status: nextStatus,
          });
        }}
        tone={isActive ? "amber" : "green"}
      />
      <IconButton
        disabled={!canManage || running === `delete_key:${apiKey.id}`}
        icon={Trash2}
        label="Excluir"
        loading={running === `delete_key:${apiKey.id}`}
        onClick={() => confirmDeleteKey(apiKey)}
        tone="rose"
      />
    </RowActions>
  );
}

function WebhookEventPicker() {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">Eventos</p>
      {webhookEventGroups.map((group) => (
        <div key={group.title} className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-500">{group.title}</span>
            <span className="text-sm text-slate-600">{group.events.length}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {group.events.map((event) => (
              <label key={event.value} className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/35 px-3 text-sm text-slate-600">
                <input
                  className="h-3.5 w-3.5 accent-cyan-400"
                  defaultChecked={"defaultChecked" in event && event.defaultChecked === true}
                  name="events"
                  type="checkbox"
                  value={event.value}
                />
                <span className="min-w-0">
                  <span className="block truncate" style={{ color: "var(--ch-text)" }}>{event.label}</span>
                  <span className="block truncate text-sm tracking-wider text-slate-600">{event.value}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}



function IdentityCell({ title, subtitle, icon: Icon }: { title: string; subtitle: string; icon: LucideIcon }) {
  return (
    <div className="flex min-w-[210px] items-center gap-2">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-emerald-700">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{title}</p>
        <p className="truncate text-sm tracking-wider text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function InstanceCell({ instance }: { instance: ClientGatewayInstance }) {
  const label = getInstanceDisplayTitle(instance);

  return (
    <div className="flex min-w-[230px] items-center gap-2">
      <WhatsappAvatar fallback={label} imageUrl={instance.profileImageUrl} />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{label}</p>
        <p className="truncate text-sm tracking-wider text-slate-500">{instance.id}</p>
      </div>
    </div>
  );
}

function getInstanceDisplayTitle(instance: ClientGatewayInstance) {
  const phoneLabel = instance.phoneNumber ? formatPhone(instance.phoneNumber) : null;

  return normalizeWhatsappInstanceDisplayName(instance.displayName, [
    instance.phoneNumber,
    instance.providerInstanceId,
    instance.id,
  ]) ?? phoneLabel ?? instance.id;
}

function WhatsappAvatar({ fallback, imageUrl }: { fallback: string; imageUrl: string | null }) {
  return (
    <div
      className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border bg-white text-slate-700"
      style={{ borderColor: "var(--ch-border)" }}
      title={imageUrl ? "Foto do WhatsApp conectado" : "Foto pendente"}
    >
      {imageUrl ? (
        <Image alt={`Foto do WhatsApp ${fallback}`} className="object-cover" fill sizes="40px" src={imageUrl} unoptimized />
      ) : (
        <span className="text-sm font-semibold">{getInitials(fallback)}</span>
      )}
    </div>
  );
}

function TextCell({ value, muted }: { value: string; muted?: string | null }) {
  return (
    <div className="min-w-[130px]">
      <p className="truncate text-sm" style={{ color: "var(--ch-text)" }}>{value}</p>
      {muted && <p className="mt-1 max-w-[260px] truncate text-sm tracking-wider text-slate-500">{muted}</p>}
    </div>
  );
}

function InfoTile({ label, value, copyValue }: { label: string; value: string; copyValue?: string }) {
  return (
    <div className="rounded-xl px-3 py-2.5" style={{ background: "var(--ch-panel-2)", border: "1px solid var(--ch-border)" }}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{label}</p>
        {copyValue && <IconButton icon={Copy} label="Copiar" onClick={() => copyText(copyValue)} tone="cyan" />}
      </div>
      <p className="mt-1 break-all text-sm text-slate-200">{value}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function ActionButton({
  children,
  disabled,
  loading,
  onClick,
  type = "button",
}: {
  children: string;
  disabled?: boolean;
  loading: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return (
    <button
      className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-cyan-500/10 px-3 text-sm text-emerald-700 transition hover:bg-cyan-500/15 disabled:opacity-55"
      disabled={disabled || loading}
      onClick={onClick}
      type={type}
    >
      {loading ? "Executando..." : children}
    </button>
  );
}

function IconButton({
  disabled,
  icon: Icon,
  label,
  loading,
  onClick,
  tone = "cyan",
}: {
  disabled?: boolean;
  icon: LucideIcon;
  label: string;
  loading?: boolean;
  onClick: () => void;
  tone?: "cyan" | "green" | "amber" | "rose";
}) {
  const toneClass = {
    cyan: "border-slate-200 bg-cyan-500/10 text-emerald-700 hover:bg-cyan-500/15",
    green: "border-emerald-200 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15",
    amber: "border-amber-200 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15",
    rose: "border-rose-500/25 bg-rose-500/10 text-red-700 hover:bg-rose-500/15",
  }[tone];

  return (
    <button
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-sm transition disabled:opacity-45", toneClass)}
      disabled={disabled || loading}
      onClick={onClick}
      title={label}
      type="button"
    >
      {loading ? <RefreshCcw className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
      {label}
    </button>
  );
}

function WebhookActions({
  canManage,
  endpoint,
  running,
  runAction,
}: {
  canManage: boolean;
  endpoint: ClientGatewayEndpoint;
  running: string | null;
  runAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
}) {
  const nextStatus = endpoint.status === "active" ? "paused" : "active";

  return (
    <RowActions>
      <IconButton
        icon={Copy}
        label="URL"
        onClick={() => copyText(endpoint.url)}
        tone="cyan"
      />
      <IconButton
        disabled={!canManage || running === `set_webhook_status:${endpoint.id}`}
        icon={endpoint.status === "active" ? Pause : Play}
        label={endpoint.status === "active" ? "Pausar" : "Ativar"}
        loading={running === `set_webhook_status:${endpoint.id}`}
        onClick={() => runAction(`set_webhook_status:${endpoint.id}`, { action: "set_webhook_status", webhookId: endpoint.id, status: nextStatus })}
        tone={endpoint.status === "active" ? "amber" : "green"}
      />
      <IconButton
        disabled={!canManage || endpoint.status !== "active" || running === `test_webhook:${endpoint.id}`}
        icon={Send}
        label="Testar"
        loading={running === `test_webhook:${endpoint.id}`}
        onClick={() => runAction(`test_webhook:${endpoint.id}`, { action: "test_webhook", webhookId: endpoint.id })}
        tone="cyan"
      />
      <IconButton
        disabled={!canManage || running === `archive_webhook:${endpoint.id}`}
        icon={Trash2}
        label="Arquivar"
        loading={running === `archive_webhook:${endpoint.id}`}
        onClick={() => runAction(`archive_webhook:${endpoint.id}`, { action: "set_webhook_status", webhookId: endpoint.id, status: "archived" })}
        tone="rose"
      />
    </RowActions>
  );
}

function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex min-w-[170px] flex-wrap gap-2">{children}</div>;
}

function LinkButton({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <a
      className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-cyan-500/10 px-3 text-sm text-emerald-700 transition hover:bg-cyan-500/15"
      href={href}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </a>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl p-3 text-sm leading-5 text-slate-700" style={{ background: "#05070b", border: "1px solid var(--ch-border)" }}>
      <code>{code}</code>
    </pre>
  );
}

function EmptyCopy({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl p-8 text-center" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-emerald-700">
        <ShieldCheck className="h-5 w-5" />
      </div>
      <p className="mt-4 text-[15px] font-semibold" style={{ color: "var(--ch-text)" }}>{title}</p>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">{text}</p>
    </div>
  );
}

function instanceTone(status: string): StatusTone {
  if (status === "connected") return "online";
  if (status === "error" || status === "blocked") return "critical";
  if (status === "qr_pending" || status === "draft") return "warning";
  return "idle";
}

function isPasskeyBlockedInstance(instance: ClientGatewayInstance) {
  const attempt = instance.connectionDiagnostics?.latestAttempt;
  const reason = `${attempt?.lastDisconnectReason ?? ""} ${attempt?.finalReason ?? ""}`.toLowerCase();

  return attempt?.finalStatus === "passkey_blocked"
    || reason.includes("passkey")
    || reason.includes("chave de acesso")
    || reason.includes("access key")
    || reason.includes("security key")
    || reason.includes("webauthn");
}

function deliveryTone(delivery: ClientGatewayDelivery): StatusTone {
  if (delivery.status === "delivered") return "online";
  if (delivery.status === "queued") return "warning";
  return "critical";
}


function healthLabel(status: string | null | undefined) {
  if (status === "ok") return "Tudo certo";
  if (status === "warning") return "Atenção";
  if (status === "critical") return "Com falha";
  return "Sem verificação";
}

function healthSummaryDetail(health: ClientGatewayHealthSummary | null | undefined) {
  if (!health) return "Aguardando a primeira verificação";
  if (!health.provider.total && !health.webhooks.total) return "Nada para verificar ainda";
  return `${health.provider.ok}/${health.provider.total} conexões · ${health.webhooks.ok}/${health.webhooks.total} webhooks`;
}

function healthSignalDetail(health: ClientGatewayHealthSignal | null | undefined) {
  if (!health) return "aguardando check";
  const parts = [
    health.message,
    formatLatency(health.latencyMs),
    formatDate(health.checkedAt),
  ].filter(Boolean);

  return parts.join(" / ");
}

function successMessage(action: string) {
  if (action.startsWith("delete_instance")) return "Instancia excluida da ConnectyHub e do provedor.";
  if (action.startsWith("revoke_key")) return "Chave revogada.";
  if (action.startsWith("set_key_status")) return "Chave atualizada.";
  if (action.startsWith("delete_key")) return "Chave excluida.";
  if (action.startsWith("set_webhook_status")) return "Webhook atualizado.";
  if (action.startsWith("test_webhook")) return "Teste enviado.";
  if (action.startsWith("retry_delivery")) return "Entrega reenviada.";

  const messages: Record<string, string> = {
    ensure_client: "API WhatsApp ativada.",
    create_key: "Chave API gerada.",
    create_webhook: "Webhook criado.",
  };

  return messages[action] ?? "Acao concluida.";
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Sem registro";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Data invalida";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatLatency(value: number | null | undefined) {
  if (typeof value !== "number") return "Sem dados";
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}s`;
  return `${value}ms`;
}

function formatPhone(value: string | null | undefined) {
  if (!value) return "Sem numero";
  const digits = value.replace(/\D/g, "");

  if (digits.length === 13) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }

  if (digits.length === 12) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }

  return value;
}

function formatLimit(value: number | null) {
  return typeof value === "number" ? `${value.toLocaleString("pt-BR")} mensagens` : "Sem limite definido";
}

function getInitials(value: string) {
  const parts = value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  return (parts.map((part) => part[0]).join("") || "WA").toUpperCase();
}

function copyText(value: string) {
  void navigator.clipboard?.writeText(value).catch(() => undefined);
}

const inputClassName =
  "h-9 w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 text-sm text-slate-100 outline-none transition focus:border-cyan-400";
