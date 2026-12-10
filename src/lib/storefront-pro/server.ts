import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { storefrontProDemoConfig } from "./demo-config";
import { normalizeStorefrontProConfig } from "./normalize";
import type { StorefrontProConfig } from "./types";

// Configuração do editor da loja (Vitrine Pro), uma por empresa.
// Fica em intelligence_memory com memory_type próprio, separada das
// configurações do catálogo, para não alterar a loja pública atual.

const MEMORY_TYPE = "storefront_pro_settings";
export const STOREFRONT_PRO_MAX_BYTES = 400_000;

export class StorefrontProConflict extends Error {
  constructor() {
    super("A configuração foi alterada em outra aba. Recarregue o editor antes de salvar.");
    this.name = "StorefrontProConflict";
  }
}

type Row = { id: string; metadata: Record<string, unknown> | null; updated_at: string | null };

function settingsId(organizationId: string) {
  const seed = createHash("sha256").update(`${MEMORY_TYPE}:${organizationId}`).digest("hex");
  return `${seed.slice(0, 8)}-${seed.slice(8, 12)}-5${seed.slice(13, 16)}-a${seed.slice(17, 20)}-${seed.slice(20, 32)}`;
}

/** Modelo inicial para quem ainda não salvou: o padrão com o nome da empresa. */
export function defaultStorefrontProConfig(storeName: string): StorefrontProConfig {
  const name = storeName.trim().slice(0, 80) || "Minha loja";
  const base = structuredClone(storefrontProDemoConfig);
  return {
    ...base,
    storeName: name,
    logoText: name.toUpperCase().slice(0, 18),
    logoSubtitle: "",
    logoMark: name.charAt(0).toUpperCase(),
    footer: { ...base.footer, copyright: `© ${new Date().getFullYear()} ${name}. Todos os direitos reservados.` },
  };
}

export async function loadStorefrontProSettings(input: { client: SupabaseClient; organizationId: string; storeName: string; initialConfig?: StorefrontProConfig }) {
  const { data, error } = await input.client
    .from("intelligence_memory")
    .select("id, metadata, updated_at")
    .eq("scope", "organization")
    .eq("organization_id", input.organizationId)
    .eq("memory_type", MEMORY_TYPE)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<Row>();
  if (error) throw new Error(`Não foi possível carregar o editor da loja: ${error.message}`);

  const fallback = defaultStorefrontProConfig(input.storeName);
  const saved = data?.metadata?.config;
  return {
    config: saved ? normalizeStorefrontProConfig(saved, fallback) : (input.initialConfig ?? fallback),
    revision: data?.updated_at ?? null,
    saved: Boolean(saved),
    /** Vitrine Pro é o padrão da plataforma: só fica desligada se a empresa voltar ao visual anterior. */
    published: saved ? data?.metadata?.published !== false : true,
    /** Loja ligada para os compradores. Ligada por padrão; a empresa pode desligar na página Loja. */
    storeEnabled: data?.metadata?.store_enabled !== false,
  };
}

/**
 * Layout da loja pública. A Vitrine Pro é o padrão da plataforma: sem configuração salva usa o
 * modelo inicial montado com os dados da loja; null só quando a empresa voltou ao visual anterior.
 */
export async function loadPublishedStorefrontPro(input: { client: SupabaseClient; organizationId: string; storeName: string; initialConfig: StorefrontProConfig }): Promise<{ config: StorefrontProConfig | null; storeEnabled: boolean }> {
  try {
    const settings = await loadStorefrontProSettings(input);
    return { config: settings.published ? settings.config : null, storeEnabled: settings.storeEnabled };
  } catch (error) {
    console.error("[storefront-pro] falha ao carregar layout salvo; usando o modelo inicial", error instanceof Error ? error.message : error);
    return { config: input.initialConfig, storeEnabled: true };
  }
}

/** Liga ou desliga a loja pública da empresa sem mexer no layout salvo. */
export async function setStorefrontEnabled(input: { client: SupabaseClient; organizationId: string; userId: string; enabled: boolean }) {
  const { data: existing, error: readError } = await input.client
    .from("intelligence_memory")
    .select("id, metadata, updated_at")
    .eq("scope", "organization")
    .eq("organization_id", input.organizationId)
    .eq("memory_type", MEMORY_TYPE)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<Row>();
  if (readError) throw new Error(`Não foi possível verificar a loja: ${readError.message}`);
  const now = new Date().toISOString();
  const metadata = { ...(existing?.metadata ?? { schema_version: 1 }), store_enabled: input.enabled, updated_by: input.userId, updated_from: "storefront_status" };
  const { error } = existing
    ? await input.client.from("intelligence_memory").update({ metadata, updated_at: now }).eq("id", existing.id).eq("organization_id", input.organizationId).eq("memory_type", MEMORY_TYPE)
    : await input.client.from("intelligence_memory").insert({
        id: settingsId(input.organizationId),
        scope: "organization",
        organization_id: input.organizationId,
        memory_type: MEMORY_TYPE,
        title: "Editor da loja (Vitrine Pro)",
        content: input.enabled ? "Loja pública ligada." : "Loja pública desligada.",
        importance: 0.3,
        tags: ["storefront_pro"],
        metadata,
        created_at: now,
        updated_at: now,
      });
  if (error) throw new Error(`Não foi possível ${input.enabled ? "ativar" : "desativar"} a loja: ${error.message}`);
  return { storeEnabled: input.enabled };
}

export async function saveStorefrontProSettings(input: {
  client: SupabaseClient;
  organizationId: string;
  userId: string;
  storeName: string;
  config: unknown;
  revision: string | null;
  /** true ativa na loja pública, false volta à loja atual, undefined mantém como está. */
  published?: boolean;
}) {
  const fallback = defaultStorefrontProConfig(input.storeName);
  const config = normalizeStorefrontProConfig(input.config, fallback);
  const now = new Date().toISOString();

  const { data: existing, error: readError } = await input.client
    .from("intelligence_memory")
    .select("id, metadata, updated_at")
    .eq("scope", "organization")
    .eq("organization_id", input.organizationId)
    .eq("memory_type", MEMORY_TYPE)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<Row>();
  if (readError) throw new Error(`Não foi possível verificar a configuração atual: ${readError.message}`);
  if ((existing?.updated_at ?? null) !== (input.revision ?? null)) throw new StorefrontProConflict();

  const payload = {
    scope: "organization",
    organization_id: input.organizationId,
    memory_type: MEMORY_TYPE,
    title: "Editor da loja (Vitrine Pro)",
    content: `Layout configurado da loja ${config.storeName}: ${config.sections.filter((s) => s.enabled).length} seções na página inicial, ${config.customPages.length} páginas extras.`,
    importance: 0.3,
    tags: ["storefront_pro"],
    metadata: {
      config,
      schema_version: 1,
      published: input.published ?? (existing ? existing.metadata?.published !== false : true),
      store_enabled: existing?.metadata?.store_enabled !== false,
      updated_by: input.userId,
      updated_from: "storefront_pro_editor",
    },
    updated_at: now,
  };

  let query;
  if (existing) {
    const update = input.client
      .from("intelligence_memory")
      .update(payload)
      .eq("id", existing.id)
      .eq("organization_id", input.organizationId)
      .eq("memory_type", MEMORY_TYPE);
    query = existing.updated_at ? update.eq("updated_at", existing.updated_at) : update.is("updated_at", null);
  } else {
    query = input.client.from("intelligence_memory").insert({ ...payload, id: settingsId(input.organizationId), created_at: now });
  }
  const { data, error } = await query.select("id, updated_at").maybeSingle<{ id: string; updated_at: string }>();
  if (error?.code === "23505" || (!error && !data)) throw new StorefrontProConflict();
  if (error || !data) throw new Error(error?.message ?? "Não foi possível salvar a configuração da loja.");

  return { config, revision: data.updated_at, published: payload.metadata.published };
}

/** Agente escolhido no editor da loja para atender pelo WhatsApp (null se nenhum ou se falhar a leitura). */
export async function loadStorefrontAgentId(client: SupabaseClient, organizationId: string): Promise<string | null> {
  try {
    return await readStorefrontAgentId(client, organizationId);
  } catch {
    return null;
  }
}

async function readStorefrontAgentId(client: SupabaseClient, organizationId: string): Promise<string | null> {
  const { data, error } = await client
    .from("intelligence_memory")
    .select("metadata")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .eq("memory_type", MEMORY_TYPE)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ metadata: Record<string, unknown> | null }>();
  if (error || !data) return null;
  const config = data.metadata?.config as { whatsapp?: { enabled?: unknown; agentId?: unknown } } | undefined;
  const agentId = config?.whatsapp?.enabled === false ? null : config?.whatsapp?.agentId;
  return typeof agentId === "string" && /^[0-9a-f-]{36}$/i.test(agentId) ? agentId : null;
}
