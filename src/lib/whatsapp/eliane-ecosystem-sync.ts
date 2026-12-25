import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { clientPanelGuide, panelVersion } from "@/lib/panel-map/model";
import { recordPanelRelease } from "@/lib/panel-map/releases";
import { createServiceClient } from "@/lib/supabase/service";
import {
  ensureElianeOperationalKnowledge,
  isElianeWhatsappAgentIdentity,
  type ElianeSectorContext,
} from "./eliane-agent";

type JsonRecord = Record<string, unknown>;

type ElianeAgentRow = {
  id: string;
  name: string;
  persona_name: string | null;
  prompt: string | null;
  sector_code: string | null;
  sector_name: string | null;
  metadata: JsonRecord | null;
};

type SectorRow = {
  id: string;
  sector_code: string;
  name: string;
  description: string | null;
};

type EcosystemAreaDefinition = {
  key: string;
  title: string;
  table: string;
  dateColumn: "created_at" | "updated_at";
};

type EcosystemAreaSnapshot = EcosystemAreaDefinition & {
  count: number | null;
  latestAt: string | null;
  latestId: string | null;
  changedRecently: boolean;
  error: string | null;
};

type EcosystemSnapshot = {
  checkedAt: string;
  lookbackSince: string;
  buildFingerprint: string | null;
  areas: EcosystemAreaSnapshot[];
};

export const elianeEcosystemSyncEventName = "connectyhub/eliane.ecosystem.sync.requested";
export const elianeEcosystemKnowledgeSource = "eliane_ecosystem_sync";
export const elianeEcosystemKnowledgeTitle = "Painel do cliente hoje: menus e novidades";

const ecosystemLookbackHours = 24;

const ecosystemAreas: EcosystemAreaDefinition[] = [
  { key: "client_companies", title: "Empresas e workspaces de clientes", table: "organizations", dateColumn: "updated_at" },
  { key: "agents", title: "Agentes de clientes e internos", table: "agent_registry", dateColumn: "updated_at" },
  { key: "internal_sectors", title: "Setores internos da ConnectyHub", table: "platform_whatsapp_sectors", dateColumn: "updated_at" },
  { key: "whatsapp_instances", title: "Conexoes WhatsApp", table: "whatsapp_instances", dateColumn: "updated_at" },
  { key: "voices", title: "Vozes clonadas e vozes premium", table: "customer_voices", dateColumn: "updated_at" },
  { key: "knowledge", title: "Conhecimentos, links e produtos em memoria", table: "intelligence_memory", dateColumn: "updated_at" },
  { key: "catalog_imports", title: "Importacao de catalogo por IA", table: "sales_catalog_import_jobs", dateColumn: "updated_at" },
  { key: "catalog_orders", title: "Pedidos, checkout e vendas pelo catalogo", table: "sales_catalog_orders", dateColumn: "updated_at" },
  { key: "platform_products", title: "Produtos ConnectyHub para importacao/comissao", table: "platform_products", dateColumn: "updated_at" },
  { key: "billing_plans", title: "Planos, creditos e limites", table: "billing_plans", dateColumn: "updated_at" },
  { key: "integrations", title: "Integracoes externas", table: "integration_providers", dateColumn: "updated_at" },
];

/** Hourly check: a release that went live since the last sync teaches the clone right away. */
export async function elianeKnowsThisRelease(client: SupabaseClient = createServiceClient()) {
  const version = panelVersion();
  if (!version) return true;
  const { data, error } = await client
    .from("intelligence_memory")
    .select("metadata")
    .eq("scope", "platform")
    .is("organization_id", null)
    .eq("memory_type", "knowledge_file")
    .contains("metadata", { admin_whatsapp: true, source: elianeEcosystemKnowledgeSource });
  if (error) throw new Error(`Nao foi possivel conferir a memoria da Eliane: ${error.message}`);
  return Boolean(data?.length) && data.every((row) => readRecord(row.metadata)?.build_fingerprint === version);
}

export async function syncElianeEcosystemKnowledge(input: {
  client?: SupabaseClient;
  now?: Date;
  triggerSource?: string | null;
} = {}) {
  const client = input.client ?? createServiceClient();
  const now = input.now ?? new Date();
  const checkedAt = now.toISOString();
  await recordPanelRelease(client);
  const agents = await findElianeAgents(client);

  if (agents.length === 0) {
    return {
      status: "skipped" as const,
      reason: "eliane_agent_not_found",
      checkedAt,
    };
  }

  const primaryAgent = agents[0];
  const primarySector = await resolveElianeSector(client, primaryAgent);
  if (!primarySector) {
    return {
      status: "skipped" as const,
      reason: "eliane_sector_not_found",
      agentId: primaryAgent.id,
      checkedAt,
    };
  }

  const snapshot = await buildEcosystemSnapshot(client, now);
  // The totals and dates of the snapshot stay in the metadata: the clone repeats what she reads to customers.
  const content = clientPanelGuide();
  let primaryMemoryId: string | null = null;

  for (const agent of agents) {
    const sector = (await resolveElianeSector(client, agent)) ?? primarySector;
    await ensureElianeOperationalKnowledge({
      client,
      sector,
      agentId: agent.id,
    });
    const memoryId = await upsertElianeEcosystemMemory(client, {
      agentId: agent.id,
      sector,
      content,
      snapshot,
      triggerSource: input.triggerSource ?? "inngest",
    });
    if (agent.id === primaryAgent.id) {
      primaryMemoryId = memoryId;
    }
  }

  return {
    status: "synced" as const,
    agentId: primaryAgent.id,
    syncedAgentIds: agents.map((agent) => agent.id),
    sectorId: primarySector.id,
    memoryId: primaryMemoryId,
    checkedAt,
    changedAreas: snapshot.areas.filter((area) => area.changedRecently).map((area) => area.key),
    warnings: snapshot.areas.filter((area) => area.error).map((area) => ({ area: area.key, error: area.error })),
  };
}

async function findElianeAgents(client: SupabaseClient) {
  const { data, error } = await client
    .from("agent_registry")
    .select("id, name, persona_name, prompt, sector_code, sector_name, metadata")
    .eq("scope", "platform")
    .is("organization_id", null)
    .neq("status", "archived")
    .contains("metadata", { admin_whatsapp: true, agent_kind: "whatsapp" })
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(`Nao foi possivel localizar a Eliane: ${error.message}`);
  }

  return ((data ?? []) as ElianeAgentRow[]).filter((agent) =>
    isElianeWhatsappAgentIdentity({
      name: agent.name,
      personaName: agent.persona_name,
      metadata: agent.metadata,
      prompt: agent.prompt,
    }),
  );
}

async function resolveElianeSector(client: SupabaseClient, agent: ElianeAgentRow): Promise<ElianeSectorContext | null> {
  const metadata = readRecord(agent.metadata);
  const sectorId = readString(metadata?.sector_id);

  if (sectorId) {
    const sector = await loadSectorBy(client, "id", sectorId);
    if (sector) return sector;
  }

  if (agent.sector_code) {
    const sector = await loadSectorBy(client, "sector_code", agent.sector_code);
    if (sector) return sector;
  }

  return null;
}

async function loadSectorBy(client: SupabaseClient, column: "id" | "sector_code", value: string) {
  const { data, error } = await client
    .from("platform_whatsapp_sectors")
    .select("id, sector_code, name, description")
    .eq(column, value)
    .neq("status", "archived")
    .maybeSingle<SectorRow>();

  if (error) {
    throw new Error(`Nao foi possivel carregar o setor da Eliane: ${error.message}`);
  }

  if (!data) return null;

  return {
    id: data.id,
    sectorCode: data.sector_code,
    name: data.name,
    description: data.description,
  };
}

async function buildEcosystemSnapshot(client: SupabaseClient, now: Date): Promise<EcosystemSnapshot> {
  const checkedAt = now.toISOString();
  const lookbackSince = new Date(now.getTime() - ecosystemLookbackHours * 60 * 60 * 1000).toISOString();
  const areas = await Promise.all(ecosystemAreas.map((area) => loadAreaSnapshot(client, area, lookbackSince)));

  return {
    checkedAt,
    lookbackSince,
    buildFingerprint: panelVersion(),
    areas,
  };
}

async function loadAreaSnapshot(
  client: SupabaseClient,
  area: EcosystemAreaDefinition,
  lookbackSince: string,
): Promise<EcosystemAreaSnapshot> {
  const { data, count, error } = await client
    .from(area.table)
    .select(`id, ${area.dateColumn}`, { count: "exact" })
    .order(area.dateColumn, { ascending: false })
    .limit(1);

  if (error) {
    return {
      ...area,
      count: null,
      latestAt: null,
      latestId: null,
      changedRecently: false,
      error: error.message,
    };
  }

  const latest = readRecord((data ?? [])[0]);
  const latestAt = readString(latest?.[area.dateColumn]);

  return {
    ...area,
    count: count ?? 0,
    latestAt,
    latestId: readString(latest?.id),
    changedRecently: Boolean(latestAt && Date.parse(latestAt) >= Date.parse(lookbackSince)),
    error: null,
  };
}

async function upsertElianeEcosystemMemory(
  client: SupabaseClient,
  input: {
    agentId: string;
    sector: ElianeSectorContext;
    content: string;
    snapshot: EcosystemSnapshot;
    triggerSource: string;
  },
) {
  const metadata = {
    admin_whatsapp: true,
    sector_id: input.sector.id,
    sector_code: input.sector.sectorCode,
    sector_name: input.sector.name,
    agent_id: input.agentId,
    source: elianeEcosystemKnowledgeSource,
    managed_by: "connectyhub_eliane_ecosystem_sync",
    trigger_source: input.triggerSource,
    checked_at: input.snapshot.checkedAt,
    lookback_since: input.snapshot.lookbackSince,
    build_fingerprint: input.snapshot.buildFingerprint,
    changed_areas: input.snapshot.areas.filter((area) => area.changedRecently).map((area) => area.key),
    warning_areas: input.snapshot.areas.filter((area) => area.error).map((area) => area.key),
  };

  const { data: existing, error: lookupError } = await client
    .from("intelligence_memory")
    .select("id")
    .eq("scope", "platform")
    .is("organization_id", null)
    .eq("memory_type", "knowledge_file")
    .contains("metadata", { admin_whatsapp: true, sector_id: input.sector.id, source: elianeEcosystemKnowledgeSource })
    .maybeSingle<{ id: string }>();

  if (lookupError) {
    throw new Error(`Nao foi possivel validar memoria viva da Eliane: ${lookupError.message}`);
  }

  const payload = {
    title: elianeEcosystemKnowledgeTitle,
    content: input.content,
    importance: 0.96,
    tags: ["knowledge_base", "platform_whatsapp_sector", "whatsapp_agent", "eliane_ecosystem_sync"],
    created_by_agent_id: input.agentId,
    metadata,
  };

  if (existing?.id) {
    const { error } = await client
      .from("intelligence_memory")
      .update(payload)
      .eq("id", existing.id);

    if (error) {
      throw new Error(`Nao foi possivel atualizar memoria viva da Eliane: ${error.message}`);
    }

    return existing.id;
  }

  const { data, error } = await client
    .from("intelligence_memory")
    .insert({
      scope: "platform",
      organization_id: null,
      memory_type: "knowledge_file",
      ...payload,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel registrar memoria viva da Eliane.");
  }

  return data.id;
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
