import "server-only";
import { officialConnectionSummaries } from "@/lib/meta/whatsapp-connection-overview";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClientCompany } from "@/lib/client-os/companies";
import { listClientCompanies } from "@/lib/client-os/companies";
import { requireHeadOffice } from "@/lib/admin/operation-workspace";
import {
  listClientSalesCatalogPaymentIntegrations,
  listClientSalesCatalogSettings,
} from "@/lib/client-os/sales-catalog";
import { maintenanceIntegrations, type CredentialKind, type CredentialRequirement } from "@/lib/maintenance-vault";
import {
  createDefaultSalesCatalogAsaasSettings,
  createDefaultSalesCatalogPagBankSettings,
  type ClientSalesCatalogPaymentIntegration,
  type ClientSalesCatalogSettings,
  type SalesCatalogAsaasSettings,
  type SalesCatalogPagBankSettings,
} from "@/lib/sales-catalog/shared";
import { createServiceClient } from "@/lib/supabase/service";
import {
  getGrowthIntegrationAssets,
  summarizeGrowthAssets,
  type GrowthIntegrationAsset,
} from "./growth-integrations";

export type IntegrationCategory =
  | "payments"
  | "ads"
  | "commerce"
  | "calendar"
  | "shipping"
  | "webhooks";

export type IntegrationProviderStatus = "active" | "next" | "planned" | "built_in";
export type IntegrationProviderMode = "external" | "internal" | "hybrid";
export type IntegrationConnectionStatus =
  | "connected"
  | "pending"
  | "available"
  | "planned"
  | "disabled"
  | "error"
  | "not_configured";

export type ClientIntegrationProvider = {
  id: string;
  name: string;
  category: IntegrationCategory;
  status: IntegrationProviderStatus;
  mode: IntegrationProviderMode;
  headline: string;
  summary: string;
  phase: string;
  primaryUse: string;
  actionLabel: string;
  actionHref: string | null;
  items: string[];
  metrics: string[];
};

export type ClientIntegrationConnection = {
  providerId: string;
  companyId: string;
  companyName: string;
  status: IntegrationConnectionStatus;
  label: string;
  detail: string;
  accountLabel: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  managementHref: string | null;
  metadata: Record<string, unknown>;
};

export type ClientIntegrationWebhookEndpoint = {
  id: string;
  companyId: string;
  providerId: string;
  label: string;
  status: "active" | "paused" | "disabled";
  urlPath: string;
  endpointUrl: string | null;
  events: string[];
  receivedCount: number;
  lastReceivedAt: string | null;
  lastError: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ClientIntegrationCredentialDefinition = {
  providerId: string;
  integrationId: string;
  envName: string;
  label: string;
  kind: CredentialKind;
  requirement: CredentialRequirement;
  help: string;
};

export type ClientIntegrationCredentialSnapshot = {
  id: string;
  companyId: string;
  providerId: string;
  integrationId: string;
  envName: string;
  label: string;
  kind: CredentialKind;
  requirement: CredentialRequirement;
  displayValue: string;
  configured: boolean;
  updatedAt: string | null;
};

export type ClientIntegrationActionLog = {
  id: string;
  companyId: string | null;
  providerId: string | null;
  action: string;
  status: "success" | "warning" | "error";
  metadata: Record<string, unknown>;
  createdAt: string | null;
};

export type ClientGrowthIntegrationAsset = GrowthIntegrationAsset;

export type ClientIntegrationPagBankPreference = {
  companyId: string;
  settings: SalesCatalogPagBankSettings;
  configured: boolean;
  updatedAt: string | null;
};

export type ClientIntegrationAsaasPreference = {
  companyId: string;
  settings: SalesCatalogAsaasSettings;
  configured: boolean;
  updatedAt: string | null;
};

export type ClientIntegrationHubState = {
  officialWhatsapp?: Record<string, import("@/lib/meta/whatsapp-connection-summary").OfficialConnectionSummary>;
  schemaReady: boolean;
  schemaMessage: string | null;
  appBaseUrl: string | null;
  companies: ClientCompany[];
  selectedCompanyId: string | null;
  providers: ClientIntegrationProvider[];
  connections: ClientIntegrationConnection[];
  credentialDefinitions: ClientIntegrationCredentialDefinition[];
  credentialSnapshots: ClientIntegrationCredentialSnapshot[];
  actionLogs: ClientIntegrationActionLog[];
  webhookEndpoints: ClientIntegrationWebhookEndpoint[];
  growthAssets: ClientGrowthIntegrationAsset[];
  growthAssetsReady: boolean;
  asaasPreferences: ClientIntegrationAsaasPreference[];
  pagBankPreferences: ClientIntegrationPagBankPreference[];
};

type OrganizationIntegrationRow = {
  id: string;
  organization_id: string;
  provider_id: string;
  status: string | null;
  connection_label: string | null;
  external_account_label: string | null;
  last_sync_at: string | null;
  last_test_at: string | null;
  last_error: string | null;
  metadata: Record<string, unknown> | null;
};

type WebhookEndpointRow = {
  id: string;
  organization_id: string;
  provider_id: string;
  label: string | null;
  status: string | null;
  url_path: string | null;
  events: string[] | null;
  received_count: number | null;
  last_received_at: string | null;
  last_error: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type CredentialRow = {
  id: string;
  organization_id: string;
  integration_id: string;
  env_name: string;
  label: string;
  kind: CredentialKind;
  requirement: CredentialRequirement;
  value_preview: string;
  updated_at: string | null;
};

type IntegrationActionLogRow = {
  id: string;
  organization_id: string | null;
  provider_id: string | null;
  action: string;
  status: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
};

const clientCredentialProviderMap: Record<string, string> = {
  meta: "meta-ads",
  "google-ads": "google-growth",
};

const clientCredentialDefinitions = buildClientCredentialDefinitions();

const integrationProviders: ClientIntegrationProvider[] = [
  {
    id: "asaas",
    name: "Asaas",
    category: "payments",
    status: "active",
    mode: "external",
    headline: "Pix no WhatsApp e checkout de cartao",
    summary: "Conecte a API Key da conta Asaas da empresa; o link indicado fica separado para abertura de conta.",
    phase: "Gateway recomendado",
    primaryUse: "Gerar Pix copia e cola dentro do WhatsApp, enviar checkout rastreado para cartao e atualizar pedidos por webhook.",
    actionLabel: "Conectar Asaas",
    actionHref: null,
    items: ["Pix WhatsApp", "API Key", "Checkout cartao", "Afiliado"],
    metrics: ["pagamentos", "aprovados", "pendentes", "erros"],
  },
  {
    id: "pagbank",
    name: "PagBank",
    category: "payments",
    status: "active",
    mode: "external",
    headline: "Recebimento por Pix no checkout WhatsApp",
    summary: "Conecte a conta PagBank da empresa pelo fluxo oficial; o link indicado fica separado para abertura de conta.",
    phase: "Fase atual - gateway principal",
    primaryUse: "Receber Pix dos pedidos do catalogo, acompanhar status e atualizar pedidos automaticamente por webhook.",
    actionLabel: "Conectar PagBank",
    actionHref: null,
    items: ["Pix", "OAuth Connect", "Webhooks", "Afiliado"],
    metrics: ["pagamentos", "aprovados", "pendentes", "erros"],
  },
  {
    id: "meta-ads",
    name: "Meta Ads / Instagram / Facebook",
    category: "ads",
    status: "active",
    mode: "external",
    headline: "Acompanhamento de campanhas e leads",
    summary: "Conecte a conta de anuncios e, se houver, as contas sociais para leitura de trafego pago e organico.",
    phase: "Fase 3 - leitura ativa",
    primaryUse: "Monitorar gasto, cliques, CTR, leads reportados e sinais organicos de Instagram/Facebook.",
    actionLabel: "Configurar Meta Ads",
    actionHref: null,
    items: ["Campanhas", "Leads", "Instagram", "Facebook"],
    metrics: ["gasto", "CPL", "leads", "CTR"],
  },
  {
    id: "google-growth",
    name: "Google Ads / Business / Search Console",
    category: "ads",
    status: "active",
    mode: "external",
    headline: "Painel de aquisicao e presenca Google",
    summary: "Conecte Google Ads e Search Console para acompanhar campanhas pagas e busca organica.",
    phase: "Fase 3 - leitura ativa",
    primaryUse: "Unir anuncios, custo, cliques, conversoes reportadas e busca organica.",
    actionLabel: "Configurar Google Ads",
    actionHref: null,
    items: ["Google Ads", "Search Console", "OAuth"],
    metrics: ["cliques", "CPC", "conversoes", "organico"],
  },
  {
    id: "ecommerce-hub",
    name: "E-commerce",
    category: "commerce",
    status: "planned",
    mode: "external",
    headline: "Produtos, estoque, pedidos e carrinho",
    summary: "Camada para Shopify, WooCommerce e Nuvemshop. A ConnectyHub centraliza venda e atendimento.",
    phase: "Fase 4",
    primaryUse: "Sincronizar catalogo, estoque, pedidos e abandono de carrinho.",
    actionLabel: "Planejado",
    actionHref: null,
    items: ["Shopify", "WooCommerce", "Nuvemshop"],
    metrics: ["pedidos", "estoque", "carrinhos", "receita"],
  },
  {
    id: "calendar-hub",
    name: "Agenda ConnectyHub",
    category: "calendar",
    status: "built_in",
    mode: "hybrid",
    headline: "Agenda propria com Google Calendar opcional",
    summary: "A agenda principal sera nossa; Google Calendar entra como espelho para conflitos e convites.",
    phase: "Fase 4",
    primaryUse: "Agendamentos do WhatsApp, CRM, follow-up e sincronizacao externa opcional.",
    actionLabel: "Planejado",
    actionHref: null,
    items: ["Agenda interna", "Google Calendar opcional", "Follow-up"],
    metrics: ["reunioes", "comparecimento", "tarefas"],
  },
  {
    id: "shipping-hub",
    name: "Envios e frete",
    category: "shipping",
    status: "planned",
    mode: "hybrid",
    headline: "Camada propria de logistica",
    summary: "Comeca com provedores externos, mas preparada para regras internas de frete e retirada.",
    phase: "Fase 5",
    primaryUse: "Cotacao, rastreio, prazos, retirada e atualizacao do pedido no WhatsApp.",
    actionLabel: "Planejado",
    actionHref: null,
    items: ["Melhor Envio", "Correios", "Jadlog", "Kangu", "Loggi"],
    metrics: ["prazo", "frete", "rastreamento"],
  },
  {
    id: "webhook-universal",
    name: "Webhook Universal",
    category: "webhooks",
    status: "active",
    mode: "hybrid",
    headline: "Entrada e saida generica de eventos",
    summary: "Para receber leads externos e enviar eventos quando algo acontecer na ConnectyHub.",
    phase: "Fase 2 - base",
    primaryUse: "Conectar sistemas que ainda nao tem integracao nativa.",
    actionLabel: "Criar endpoint",
    actionHref: null,
    items: ["Entrada assinada", "Eventos no CRM", "Logs"],
    metrics: ["eventos", "erros", "ultima entrega"],
  },
];

// Kept in code but hidden from clients: PagBank (paused) and cards with nothing working behind them yet
// (e-commerce, shipping and calendar placeholders; the universal webhook only stores events).
const hiddenClientIntegrationProviders = new Set(["pagbank", "ecommerce-hub", "calendar-hub", "shipping-hub", "webhook-universal"]);
const clientVisibleIntegrationProviders = integrationProviders.filter((provider) => provider.id !== "pagbank" && !hiddenClientIntegrationProviders.has(provider.id));

export async function getClientIntegrationHub(input: {
  userId: string;
  preferredCompanyId?: string | null;
  /** The ConnectyHub's own company, when the head office opens its Contas conectadas. */
  internalCompanyId?: string;
  client?: SupabaseClient;
}): Promise<ClientIntegrationHubState> {
  const client = input.client ?? createServiceClient();
  const companies = input.internalCompanyId
    ? [await requireHeadOffice(input.userId, input.internalCompanyId)]
    : await listClientCompanies(input.userId, client);
  const catalogScope = { userId: input.userId, internalCompanyId: input.internalCompanyId, client };
  const selectedCompanyId = resolveSelectedCompanyId(companies, input.preferredCompanyId);
  const companyIds = companies.map((company) => company.id);

  const [paymentIntegrations, catalogSettings, genericResult, webhookResult, credentialResult, actionLogResult, growthAssetResult, officialWhatsapp] = await Promise.all([
    listClientSalesCatalogPaymentIntegrations(catalogScope).catch(() => []),
    listClientSalesCatalogSettings(catalogScope).catch(() => []),
    loadOrganizationIntegrations(client, companyIds),
    loadWebhookEndpoints(client, companyIds),
    loadOrganizationCredentials(client, companyIds),
    loadIntegrationActionLogs(client, companyIds),
    getGrowthIntegrationAssets({ client, organizationIds: companyIds }),
    officialConnectionSummaries(client, companyIds),
  ]);

  const connections = attachGrowthAssetSummaries([
    ...buildAsaasConnections(companies, paymentIntegrations),
    ...buildGenericConnections(companies, genericResult.rows),
    ...buildFallbackConnections(companies, genericResult.rows, webhookResult.rows),
  ], growthAssetResult.rows);
  const schemaReady = genericResult.ready && webhookResult.ready && actionLogResult.ready && growthAssetResult.ready;

  return {
    schemaReady,
    officialWhatsapp,
    schemaMessage: schemaReady ? null : "As migrations 0028, 0045, 0068 e 0073 precisam estar aplicadas no Supabase para ativar conexoes, Webhook Universal, Asaas e assets Meta/Google normalizados.",
    appBaseUrl: resolveAppBaseUrl(),
    companies,
    selectedCompanyId,
    providers: clientVisibleIntegrationProviders,
    connections,
    credentialDefinitions: clientCredentialDefinitions,
    credentialSnapshots: credentialResult.rows.map((row) => mapCredentialSnapshot(row)),
    actionLogs: actionLogResult.rows.map((row) => mapIntegrationActionLog(row)),
    webhookEndpoints: webhookResult.rows.map((row) => mapWebhookEndpoint(row)),
    growthAssets: growthAssetResult.rows,
    growthAssetsReady: growthAssetResult.ready,
    asaasPreferences: buildAsaasPreferences(companies, catalogSettings),
    pagBankPreferences: [],
  };
}

export function getIntegrationProviders() {
  return integrationProviders;
}

export function getClientIntegrationCredentialDefinitions() {
  return clientCredentialDefinitions;
}

function resolveSelectedCompanyId(companies: ClientCompany[], preferred?: string | null) {
  if (preferred && companies.some((company) => company.id === preferred)) {
    return preferred;
  }

  return companies[0]?.id ?? null;
}

function buildAsaasConnections(
  companies: ClientCompany[],
  integrations: ClientSalesCatalogPaymentIntegration[],
): ClientIntegrationConnection[] {
  return companies.map((company) => {
    const integration = integrations.find((item) => item.companyId === company.id && item.provider === "asaas");

    if (!integration) {
      return {
        providerId: "asaas",
        companyId: company.id,
        companyName: company.name,
        status: "not_configured",
        label: "Aguardando conexao",
        detail: "Conecte Asaas para liberar Pix no WhatsApp e checkout de cartao no Catalogo de Vendas.",
        accountLabel: null,
        lastSyncAt: null,
        lastError: null,
        managementHref: "/dashboard/integracoes",
        metadata: {},
      };
    }

    return {
      providerId: "asaas",
      companyId: company.id,
      companyName: company.name,
      status: mapPaymentStatus(integration.status),
      label: formatPaymentStatus(integration.status),
      detail: integration.connectedAt
        ? `Conectado em ${formatDateTime(integration.connectedAt)}`
        : "API Key Asaas registrada para esta empresa.",
      accountLabel: integration.accountLabel ?? integration.providerAccountId,
      lastSyncAt: integration.updatedAt ?? integration.connectedAt,
      lastError: integration.lastError,
      managementHref: "/dashboard/integracoes",
      metadata: {
        has_access_token: integration.hasAccessToken,
        has_webhook_secret: integration.hasWebhookSecret,
        webhook_url: integration.webhookUrl,
      },
    };
  });
}

export function buildPagBankConnections(
  companies: ClientCompany[],
  integrations: ClientSalesCatalogPaymentIntegration[],
): ClientIntegrationConnection[] {
  return companies.map((company) => {
    const integration = integrations.find((item) => item.companyId === company.id && item.provider === "pagbank");

    if (!integration) {
      return {
        providerId: "pagbank",
        companyId: company.id,
        companyName: company.name,
        status: "not_configured",
        label: "Aguardando conexao",
        detail: "Conecte PagBank para liberar checkout Pix no Catalogo de Vendas.",
        accountLabel: null,
        lastSyncAt: null,
        lastError: null,
        managementHref: "/dashboard/links",
        metadata: {},
      };
    }

    return {
      providerId: "pagbank",
      companyId: company.id,
      companyName: company.name,
      status: mapPaymentStatus(integration.status),
      label: formatPaymentStatus(integration.status),
      detail: integration.connectedAt
        ? `Conectado em ${formatDateTime(integration.connectedAt)}`
        : "Fluxo PagBank iniciado pelo Connect Authorization.",
      accountLabel: integration.accountLabel ?? integration.providerAccountId,
      lastSyncAt: integration.updatedAt ?? integration.connectedAt,
      lastError: integration.lastError,
      managementHref: "/dashboard/links",
      metadata: {
        has_access_token: integration.hasAccessToken,
        has_refresh_token: integration.hasRefreshToken,
        has_webhook_secret: integration.hasWebhookSecret,
        webhook_url: integration.webhookUrl,
      },
    };
  });
}

export function buildPagBankPreferences(
  companies: ClientCompany[],
  settings: ClientSalesCatalogSettings[],
): ClientIntegrationPagBankPreference[] {
  const settingsByCompany = new Map(settings.map((item) => [item.companyId, item]));

  return companies.map((company) => {
    const companySettings = settingsByCompany.get(company.id);

    return {
      companyId: company.id,
      settings: clonePagBankSettings(companySettings?.pagBank ?? createDefaultSalesCatalogPagBankSettings()),
      configured: companySettings?.configured ?? false,
      updatedAt: companySettings?.updatedAt ?? null,
    };
  });
}

function clonePagBankSettings(settings: SalesCatalogPagBankSettings): SalesCatalogPagBankSettings {
  return {
    ...settings,
    enabledMethods: [...settings.enabledMethods],
  };
}

function buildAsaasPreferences(
  companies: ClientCompany[],
  settings: ClientSalesCatalogSettings[],
): ClientIntegrationAsaasPreference[] {
  const settingsByCompany = new Map(settings.map((item) => [item.companyId, item]));

  return companies.map((company) => {
    const companySettings = settingsByCompany.get(company.id);

    return {
      companyId: company.id,
      settings: cloneAsaasSettings(companySettings?.asaas ?? createDefaultSalesCatalogAsaasSettings()),
      configured: companySettings?.configured ?? false,
      updatedAt: companySettings?.updatedAt ?? null,
    };
  });
}

function cloneAsaasSettings(settings: SalesCatalogAsaasSettings): SalesCatalogAsaasSettings {
  return {
    ...settings,
    enabledMethods: [...settings.enabledMethods],
  };
}

function buildGenericConnections(
  companies: ClientCompany[],
  rows: OrganizationIntegrationRow[],
): ClientIntegrationConnection[] {
  return rows.map((row) => {
    const company = companies.find((item) => item.id === row.organization_id);

    return {
      providerId: row.provider_id,
      companyId: row.organization_id,
      companyName: company?.name ?? "Empresa",
      status: mapGenericStatus(row.status),
      label: row.connection_label ?? formatGenericStatus(row.status),
      detail: row.last_sync_at ? `Ultima sincronizacao ${formatDateTime(row.last_sync_at)}` : "Conexao registrada na Central.",
      accountLabel: row.external_account_label,
      lastSyncAt: row.last_sync_at ?? row.last_test_at,
      lastError: row.last_error,
      managementHref: null,
      metadata: row.metadata ?? {},
    };
  });
}

function buildFallbackConnections(
  companies: ClientCompany[],
  rows: OrganizationIntegrationRow[],
  webhookRows: WebhookEndpointRow[],
): ClientIntegrationConnection[] {
  const existing = new Set(rows.map((row) => `${row.organization_id}:${row.provider_id}`));
  const connections: ClientIntegrationConnection[] = [];

  for (const company of companies) {
    for (const provider of clientVisibleIntegrationProviders) {
      const key = `${company.id}:${provider.id}`;

      if (provider.id === "asaas" || existing.has(key)) {
        continue;
      }

      const webhookCount = provider.id === "webhook-universal"
        ? webhookRows.filter((row) => row.organization_id === company.id).length
        : 0;

      connections.push({
        providerId: provider.id,
        companyId: company.id,
        companyName: company.name,
        status: resolveFallbackStatus(provider, webhookCount),
        label: webhookCount > 0 ? `${webhookCount} endpoint(s)` : fallbackLabel(provider),
        detail: fallbackDetail(provider, webhookCount),
        accountLabel: null,
        lastSyncAt: null,
        lastError: null,
        managementHref: provider.actionHref,
        metadata: webhookCount > 0 ? { webhook_endpoints: webhookCount } : {},
      });
    }
  }

  return connections;
}

function attachGrowthAssetSummaries(
  connections: ClientIntegrationConnection[],
  assets: ClientGrowthIntegrationAsset[],
): ClientIntegrationConnection[] {
  return connections.map((connection) => {
    if (connection.providerId !== "meta-ads" && connection.providerId !== "google-growth") {
      return connection;
    }

    const providerAssets = assets.filter((asset) =>
      asset.companyId === connection.companyId
      && asset.providerId === connection.providerId,
    );

    return {
      ...connection,
      metadata: {
        ...connection.metadata,
        growth_asset_summary: summarizeGrowthAssets(providerAssets),
      },
    };
  });
}

async function loadOrganizationIntegrations(client: SupabaseClient, companyIds: string[]) {
  if (companyIds.length === 0) {
    return { ready: true, rows: [] as OrganizationIntegrationRow[] };
  }

  const { data, error } = await client
    .from("organization_integrations")
    .select("id, organization_id, provider_id, status, connection_label, external_account_label, last_sync_at, last_test_at, last_error, metadata")
    .in("organization_id", companyIds)
    .order("updated_at", { ascending: false });

  if (error) {
    return { ready: false, rows: [] as OrganizationIntegrationRow[] };
  }

  return { ready: true, rows: (data ?? []) as OrganizationIntegrationRow[] };
}

async function loadWebhookEndpoints(client: SupabaseClient, companyIds: string[]) {
  if (companyIds.length === 0) {
    return { ready: true, rows: [] as WebhookEndpointRow[] };
  }

  const { data, error } = await client
    .from("integration_webhook_endpoints")
    .select("id, organization_id, provider_id, label, status, url_path, events, received_count, last_received_at, last_error, created_at, updated_at")
    .in("organization_id", companyIds)
    .order("created_at", { ascending: false });

  if (error) {
    return { ready: false, rows: [] as WebhookEndpointRow[] };
  }

  return { ready: true, rows: (data ?? []) as WebhookEndpointRow[] };
}

async function loadOrganizationCredentials(client: SupabaseClient, companyIds: string[]) {
  if (companyIds.length === 0) {
    return { ready: true, rows: [] as CredentialRow[] };
  }

  const integrationIds = Array.from(new Set(clientCredentialDefinitions.map((field) => field.integrationId)));
  const envNames = Array.from(new Set(clientCredentialDefinitions.map((field) => field.envName)));

  const { data, error } = await client
    .from("integration_credentials")
    .select("id, organization_id, integration_id, env_name, label, kind, requirement, value_preview, updated_at")
    .eq("scope", "organization")
    .in("organization_id", companyIds)
    .in("integration_id", integrationIds)
    .in("env_name", envNames)
    .order("updated_at", { ascending: false });

  if (error) {
    return { ready: false, rows: [] as CredentialRow[] };
  }

  return { ready: true, rows: (data ?? []) as CredentialRow[] };
}

async function loadIntegrationActionLogs(client: SupabaseClient, companyIds: string[]) {
  if (companyIds.length === 0) {
    return { ready: true, rows: [] as IntegrationActionLogRow[] };
  }

  const { data, error } = await client
    .from("integration_action_logs")
    .select("id, organization_id, provider_id, action, status, metadata, created_at")
    .in("organization_id", companyIds)
    .order("created_at", { ascending: false })
    .limit(80);

  if (error) {
    return { ready: false, rows: [] as IntegrationActionLogRow[] };
  }

  return { ready: true, rows: (data ?? []) as IntegrationActionLogRow[] };
}

function mapWebhookEndpoint(row: WebhookEndpointRow): ClientIntegrationWebhookEndpoint {
  const urlPath = row.url_path ?? `/api/webhooks/universal/${row.id}`;
  const appBaseUrl = resolveAppBaseUrl();

  return {
    id: row.id,
    companyId: row.organization_id,
    providerId: row.provider_id,
    label: row.label ?? "Webhook Universal",
    status: normalizeWebhookStatus(row.status),
    urlPath,
    endpointUrl: appBaseUrl ? `${appBaseUrl}${urlPath}` : null,
    events: Array.isArray(row.events) ? row.events : [],
    receivedCount: typeof row.received_count === "number" ? row.received_count : 0,
    lastReceivedAt: row.last_received_at,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapIntegrationActionLog(row: IntegrationActionLogRow): ClientIntegrationActionLog {
  return {
    id: row.id,
    companyId: row.organization_id,
    providerId: row.provider_id,
    action: row.action,
    status: normalizeActionLogStatus(row.status),
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  };
}

function mapCredentialSnapshot(row: CredentialRow): ClientIntegrationCredentialSnapshot {
  return {
    id: row.id,
    companyId: row.organization_id,
    providerId: clientCredentialProviderMap[row.integration_id] ?? row.integration_id,
    integrationId: row.integration_id,
    envName: row.env_name,
    label: row.label,
    kind: row.kind,
    requirement: row.requirement,
    displayValue: row.value_preview,
    configured: true,
    updatedAt: row.updated_at,
  };
}

function normalizeActionLogStatus(status: string | null): ClientIntegrationActionLog["status"] {
  if (status === "warning" || status === "error") {
    return status;
  }

  return "success";
}

function buildClientCredentialDefinitions(): ClientIntegrationCredentialDefinition[] {
  const catalog = [
    {
      providerId: "meta-ads",
      integrationId: "meta",
      fields: [
        {
          envName: "META_ACCESS_TOKEN",
          requirement: "recommended" as const,
          help: "Token de acesso com permissao para ler a conta de anuncios e insights Meta da empresa.",
        },
        {
          envName: "META_AD_ACCOUNT_ID",
          requirement: "recommended" as const,
          help: "Conta de anuncios que sera lida no dashboard Meta Ads.",
        },
        {
          envName: "INSTAGRAM_BUSINESS_ACCOUNT_ID",
          requirement: "optional" as const,
          help: "Opcional: conta Instagram Business para leitura organica quando houver acesso.",
        },
        {
          envName: "FACEBOOK_PAGE_ID",
          requirement: "optional" as const,
          help: "Opcional: pagina Facebook para leitura organica quando houver acesso.",
        },
      ],
    },
    {
      providerId: "google-growth",
      integrationId: "google-ads",
      fields: [
        {
          envName: "GOOGLE_ADS_REFRESH_TOKEN",
          requirement: "recommended" as const,
          help: "Token OAuth autorizado para a empresa. Client ID, Client secret e Developer token ficam na manutencao da plataforma.",
        },
        {
          envName: "GOOGLE_ADS_CUSTOMER_ID",
          requirement: "recommended" as const,
          help: "Conta Google Ads que sera lida no dashboard. Use apenas numeros; hifens sao aceitos.",
        },
        {
          envName: "GOOGLE_SEARCH_CONSOLE_SITE_URL",
          requirement: "optional" as const,
          help: "Opcional: propriedade do Search Console para leitura de trafego organico.",
        },
      ],
    },
  ];

  return catalog.flatMap((entry) => {
    const integration = maintenanceIntegrations.find((item) => item.id === entry.integrationId);

    return entry.fields.flatMap((clientField) => {
      const field = integration?.fields.find((item) => item.env === clientField.envName);

      if (!field) {
        return [];
      }

      return [{
        providerId: entry.providerId,
        integrationId: entry.integrationId,
        envName: field.env,
        label: field.label,
        kind: field.kind,
        requirement: clientField.requirement,
        help: clientField.help,
      }];
    });
  });
}

function mapPaymentStatus(status: ClientSalesCatalogPaymentIntegration["status"]): IntegrationConnectionStatus {
  if (status === "connected") return "connected";
  if (status === "disabled") return "disabled";
  if (status === "error") return "error";
  return "pending";
}

function mapGenericStatus(status: string | null): IntegrationConnectionStatus {
  if (status === "connected" || status === "available" || status === "disabled" || status === "error" || status === "pending") {
    return status;
  }

  return "pending";
}

function resolveFallbackStatus(provider: ClientIntegrationProvider, webhookCount: number): IntegrationConnectionStatus {
  if (webhookCount > 0) return "connected";
  if (provider.status === "active" || provider.status === "built_in") return "available";
  if (provider.status === "next") return "planned";
  return "planned";
}

function fallbackLabel(provider: ClientIntegrationProvider) {
  if (provider.id === "webhook-universal") return "Pronto para criar";
  if (provider.status === "built_in") return "Base interna";
  if (provider.status === "next") return "Proxima etapa";
  return "Planejado";
}

function fallbackDetail(provider: ClientIntegrationProvider, webhookCount: number) {
  if (webhookCount > 0) return "Endpoint universal criado para esta empresa.";
  if (provider.id === "webhook-universal") return "Aplique a migration e crie o primeiro endpoint assinado.";
  return provider.primaryUse;
}

function formatPaymentStatus(status: ClientSalesCatalogPaymentIntegration["status"]) {
  if (status === "connected") return "Conectado";
  if (status === "disabled") return "Desativado";
  if (status === "error") return "Com erro";
  return "Pendente";
}

function formatGenericStatus(status: string | null) {
  if (status === "connected") return "Conectado";
  if (status === "available") return "Disponivel";
  if (status === "disabled") return "Desativado";
  if (status === "error") return "Com erro";
  return "Pendente";
}

function normalizeWebhookStatus(status: string | null): ClientIntegrationWebhookEndpoint["status"] {
  if (status === "paused" || status === "disabled") return status;
  return "active";
}

function resolveAppBaseUrl() {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "",
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;

    try {
      const url = new URL(candidate);
      return url.origin;
    } catch {
      continue;
    }
  }

  return null;
}

function formatDateTime(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return value;

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(time));
}
