import { loadCatalogActivityDefaults } from "./activity-defaults";
import "server-only";
import { judgeProductsForCompliance } from "@/lib/compliance/product-compliance";

import type { SupabaseClient } from "@supabase/supabase-js";
import { mapSalesCatalogItem } from "@/lib/client-os/sales-catalog";
import { buildWhatsappCatalogSaveBody, catalogImageSource, planCatalogCollections } from "./whatsapp-catalog-payload";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { loadUazapiCredentials, type UazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import {
  completeSalesCatalogImportReviewJob,
  createSalesCatalogImportQueuedReviewJob,
  createSalesCatalogImportReviewJob,
  markSalesCatalogImportJobFailed,
  type ClientSalesCatalogImportJob,
  type SalesCatalogImportJobStatus,
  type SalesCatalogImportDraft,
} from "./importer";
import {
  createDefaultSalesCatalogSku,
  createSalesCatalogSlug,
  emptySalesCatalogProductFulfillment,
  emptySalesCatalogProductInventory,
  emptySalesCatalogProductOffer,
  emptySalesCatalogProductShipping,
  type ClientSalesCatalogItem,
  type SalesCatalogMedia,
} from "./shared";

type JsonRecord = Record<string, unknown>;

const uazapiRequestTimeoutMs = 18_000;
const whatsappCatalogListEndpoint = "/business/catalog/list";
const whatsappCatalogListPageTimeoutMs = 18_000;
const whatsappCatalogBackgroundPageTimeoutMs = 90_000;
const whatsappBusinessProfileProbeTimeoutMs = 8_000;
const whatsappCatalogImportJobSelect = "id, organization_id, created_by, status, settings, stats";

export const whatsappCatalogImportProcessRequestedEventName = "connectyhub/sales-catalog.whatsapp_catalog.process_requested";

type SalesCatalogMemoryRow = {
  id: string;
  organization_id: string | null;
  title: string;
  content: string;
  metadata: JsonRecord | null;
  created_at: string | null;
  updated_at: string | null;
};

type WhatsappInstanceRow = {
  id: string;
  organization_id: string | null;
  provider_instance_id: string | null;
  phone_number: string | null;
  display_name: string | null;
  status: string | null;
  instance_token_encrypted: string | null;
  metadata: JsonRecord | null;
  updated_at: string | null;
};

type NormalizedWhatsappProduct = {
  productId: string;
  title: string;
  description: string;
  price: string | null;
  currency: string;
  media: SalesCatalogMedia[];
  catalogJid: string;
  url: string | null;
  hidden: boolean;
  catalogStatus: string | null;
  availability: string | null;
  retailerId: string | null;
  importedPayload: JsonRecord;
};

type WhatsappCatalogImportJobRow = {
  id: string;
  organization_id: string;
  created_by: string | null;
  status: SalesCatalogImportJobStatus;
  settings: JsonRecord | null;
  stats: JsonRecord | null;
};

type WhatsappCatalogJidCandidate = {
  jid: string;
  reason: string;
};

type WhatsappCatalogListRequestInfo = {
  endpoint: typeof whatsappCatalogListEndpoint;
  page: number;
  catalogJid: string;
  bodyKeys: string[];
  firstPage: boolean;
  usesPagination: boolean;
  timeoutMs: number;
};

export type WhatsappCatalogImportProcessRequestedEventData = {
  jobId?: string | null;
  companyId?: string | null;
  whatsappInstanceId?: string | null;
};

export type WhatsappCatalogImportReviewResult = {
  importJob: ClientSalesCatalogImportJob;
  imported: number;
  skipped: number;
  pages: number;
  hasMore: boolean;
  catalogJid: string;
  whatsappInstanceId: string;
  agentId: string | null;
};

export type WhatsappCatalogImportQueuedResult = WhatsappCatalogImportReviewResult & {
  queued: true;
};

export type WhatsappCatalogExportFailure = { itemId: string; title: string; reason: string };
export type WhatsappCatalogExportResult = {
  items: ClientSalesCatalogItem[];
  exported: number;
  skipped: number;
  failures: WhatsappCatalogExportFailure[];
  collectionError: string | null;
  providerSupported: boolean;
  whatsappInstanceId: string;
  agentId: string | null;
};

export async function queueWhatsappCatalogImportReview(input: {
  userId: string;
  companyId: string;
  whatsappInstanceId?: string | null;
  client?: SupabaseClient;
}): Promise<WhatsappCatalogImportQueuedResult> {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({ userId: input.userId, companyId: input.companyId, client });
  const categories = await loadConfiguredCatalogCategories(client, company.id);

  if (categories.length === 0) {
    throw new Error("Cadastre e salve categorias antes de sincronizar produtos do catalogo WhatsApp.");
  }

  const instance = await requireCatalogWhatsappInstance(client, company.id, input.whatsappInstanceId);
  const token = decryptInstanceToken(instance);
  const agentId = resolveInstanceAgentId(instance);

  if (!token) {
    throw new Error("Conecte o WhatsApp antes de importar o catalogo.");
  }

  const catalogJidCandidates = resolveInstanceCatalogJidCandidates(instance);
  const catalogJid = catalogJidCandidates[0]?.jid ?? null;

  if (!catalogJid) {
    throw new Error("Nao foi possivel identificar o catalogo WhatsApp da instancia conectada.");
  }

  const titleParts = [
    "Catalogo WhatsApp",
    instance.display_name ?? instance.phone_number ?? company.name,
  ].filter(Boolean);
  const importJob = await createSalesCatalogImportQueuedReviewJob({
    client,
    companyId: company.id,
    userId: input.userId,
    sourceKind: "mixed",
    sourcePlatform: "whatsapp_catalog",
    targetMode: "connectyhub_checkout",
    defaultSalesDestination: "connectyhub_checkout",
    title: titleParts.join(" - "),
    sourceSummary: "Aguardando a Inngest buscar os produtos do catalogo WhatsApp. Depois escolha a categoria de cada produto antes de cadastrar.",
    settings: {
      whatsapp_catalog_jid: catalogJid,
      whatsapp_catalog_jid_candidates: catalogJidCandidates,
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      provider: "uazapi",
      provider_endpoint: whatsappCatalogListEndpoint,
      provider_first_page_payload_keys: ["jid"],
      provider_first_page_ignored_keys: ["after", "limit", "count", "page_size"],
      provider_page_timeout_ms: whatsappCatalogBackgroundPageTimeoutMs,
      configured_categories_snapshot: categories,
    },
    assignedAgentIds: agentId ? [agentId] : [],
    assignedWhatsappInstanceIds: [instance.id],
  });

  await client.from("intelligence_events").insert({
    scope: "organization",
    organization_id: company.id,
    source_type: "sales_catalog_import",
    source_id: importJob.id,
    event_type: "sales_catalog.whatsapp_import_queued",
    title: "Busca do catalogo WhatsApp enfileirada",
    summary: "A Inngest vai buscar os produtos no provedor e criar a previa para revisao.",
    confidence: 1,
    visibility: "organization",
    tags: ["sales_catalog", "whatsapp_catalog", "whatsapp_agent", "lead_tracking"],
    payload: {
      import_job_id: importJob.id,
      catalog_jid: catalogJid,
      catalog_jid_candidate_count: catalogJidCandidates.length,
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      categories_count: categories.length,
      provider: "uazapi",
      provider_endpoint: whatsappCatalogListEndpoint,
      first_page_payload_keys: ["jid"],
      first_page_ignored_keys: ["after", "limit", "count", "page_size"],
    },
  });

  return {
    importJob,
    imported: 0,
    skipped: 0,
    pages: 0,
    hasMore: false,
    catalogJid,
    whatsappInstanceId: instance.id,
    agentId,
    queued: true,
  };
}

export async function createWhatsappCatalogImportReview(input: {
  userId: string;
  companyId: string;
  whatsappInstanceId?: string | null;
  client?: SupabaseClient;
}): Promise<WhatsappCatalogImportReviewResult> {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({ userId: input.userId, companyId: input.companyId, client });
  const categories = await loadConfiguredCatalogCategories(client, company.id);

  if (categories.length === 0) {
    throw new Error("Cadastre e salve categorias antes de sincronizar produtos do catalogo WhatsApp.");
  }

  const instance = await requireCatalogWhatsappInstance(client, company.id, input.whatsappInstanceId);
  const token = decryptInstanceToken(instance);
  const agentId = resolveInstanceAgentId(instance);

  if (!token) {
    throw new Error("Conecte o WhatsApp antes de importar o catalogo.");
  }

  const catalogJidCandidates = resolveInstanceCatalogJidCandidates(instance);
  const catalogJid = catalogJidCandidates[0]?.jid ?? null;

  if (!catalogJid) {
    throw new Error("Nao foi possivel identificar o catalogo WhatsApp da instancia conectada.");
  }

  const credentials = await loadUazapiCredentials(client);
  const fetched = await fetchWhatsappCatalogPagesWithCandidates(credentials, token, catalogJidCandidates);
  const { drafts, skipped } = buildWhatsappCatalogImportDrafts({
    products: fetched.products,
    catalogJid: fetched.catalogJid,
    whatsappInstanceId: instance.id,
    agentId,
    now: new Date().toISOString(),
    collectionByProduct: await whatsappCollectionByProduct(credentials, token),
    categories,
  });

  if (drafts.length === 0) {
    throw new Error("Nenhum produto valido foi encontrado no catalogo WhatsApp.");
  }
  const activity = await loadCatalogActivityDefaults(client, company.id, agentId);
  for (const draft of drafts) {
    draft.salesDestination = activity.destination;
    if (activity.destination === "appointment") {
      draft.fulfillment = { ...draft.fulfillment, mode: "service", schedulingRequired: true };
      draft.warnings = draft.warnings.filter(warning => !warning.startsWith("Preco nao encontrado"));
    }
  }


  const titleParts = [
    "Catalogo WhatsApp",
    instance.display_name ?? instance.phone_number ?? company.name,
  ].filter(Boolean);
  const importJob = await createSalesCatalogImportReviewJob({
    client,
    companyId: company.id,
    userId: input.userId,
    sourceKind: "mixed",
    sourcePlatform: "whatsapp_catalog",
    targetMode: "connectyhub_checkout",
    defaultSalesDestination: "connectyhub_checkout",
    drafts,
    title: titleParts.join(" - "),
    sourceSummary: `${drafts.length} produto(s) encontrados no catalogo WhatsApp. Escolha a categoria de cada produto antes de publicar.`,
    settings: {
      whatsapp_catalog_jid: fetched.catalogJid,
      whatsapp_catalog_jid_candidates: catalogJidCandidates,
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      provider: "uazapi",
      provider_endpoint: whatsappCatalogListEndpoint,
      pages: fetched.pages,
      has_more: fetched.hasMore,
      provider_product_count: fetched.products.length,
      skipped_count: skipped,
    },
    assignedAgentIds: agentId ? [agentId] : [],
    assignedWhatsappInstanceIds: [instance.id],
  });

  await client.from("intelligence_events").insert({
    scope: "organization",
    organization_id: company.id,
    source_type: "sales_catalog_import",
    source_id: importJob.id,
    event_type: "sales_catalog.whatsapp_import_review_created",
    title: "Catalogo WhatsApp pronto para revisao",
    summary: `${drafts.length} produto(s) aguardando categoria e publicacao.`,
    confidence: 1,
    visibility: "organization",
    tags: ["sales_catalog", "whatsapp_catalog", "whatsapp_agent", "lead_tracking"],
    payload: {
      import_job_id: importJob.id,
      catalog_jid: catalogJid,
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      imported: drafts.length,
      skipped,
      pages: fetched.pages,
      has_more: fetched.hasMore,
      synced_by: input.userId,
    },
  });

  return {
    importJob,
    imported: drafts.length,
    skipped,
    pages: fetched.pages,
    hasMore: fetched.hasMore,
    catalogJid: fetched.catalogJid,
    whatsappInstanceId: instance.id,
    agentId,
  };
}

export async function processQueuedWhatsappCatalogImportReviews(input: {
  client: SupabaseClient;
  jobId?: string | null;
  companyId?: string | null;
  whatsappInstanceId?: string | null;
  limit?: number;
}) {
  let query = input.client
    .from("sales_catalog_import_jobs")
    .select(whatsappCatalogImportJobSelect)
    .eq("status", "uploaded")
    .eq("settings->>source_platform", "whatsapp_catalog")
    .order("created_at", { ascending: true })
    .limit(input.limit ?? 3);

  if (input.jobId) {
    query = query.eq("id", input.jobId);
  }

  if (input.companyId) {
    query = query.eq("organization_id", input.companyId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Nao foi possivel carregar fila de catalogo WhatsApp: ${error.message}`);
  }

  const jobs = (data ?? []) as unknown as WhatsappCatalogImportJobRow[];
  const results: Array<{
    jobId: string;
    status: SalesCatalogImportJobStatus | "skipped";
    imported?: number;
    skipped?: number;
    error?: string;
  }> = [];

  for (const queuedJob of jobs) {
    const { data: claimed, error: claimError } = await input.client
      .from("sales_catalog_import_jobs")
      .update({
        status: "extracting",
        updated_at: new Date().toISOString(),
      })
      .eq("id", queuedJob.id)
      .eq("organization_id", queuedJob.organization_id)
      .eq("status", "uploaded")
      .eq("settings->>source_platform", "whatsapp_catalog")
      .select(whatsappCatalogImportJobSelect)
      .maybeSingle<WhatsappCatalogImportJobRow>();

    if (claimError) {
      results.push({ jobId: queuedJob.id, status: "skipped", error: claimError.message });
      continue;
    }

    if (!claimed) {
      results.push({ jobId: queuedJob.id, status: "skipped" });
      continue;
    }

    try {
      const result = await processWhatsappCatalogImportReviewJob({
        client: input.client,
        companyId: claimed.organization_id,
        jobId: claimed.id,
        whatsappInstanceId: input.whatsappInstanceId,
      });

      results.push({
        jobId: result.importJob.id,
        status: result.importJob.status,
        imported: result.imported,
        skipped: result.skipped,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao processar catalogo WhatsApp.";
      await markSalesCatalogImportJobFailed({
        client: input.client,
        companyId: claimed.organization_id,
        jobId: claimed.id,
        message,
      });
      results.push({ jobId: claimed.id, status: "failed", error: message });
    }
  }

  return {
    processed: results.filter((result) => result.status !== "skipped").length,
    skipped: results.filter((result) => result.status === "skipped").length,
    results,
  };
}

async function processWhatsappCatalogImportReviewJob(input: {
  client: SupabaseClient;
  companyId: string;
  jobId: string;
  whatsappInstanceId?: string | null;
}): Promise<WhatsappCatalogImportReviewResult> {
  const { data: job, error: jobError } = await input.client
    .from("sales_catalog_import_jobs")
    .select(whatsappCatalogImportJobSelect)
    .eq("id", input.jobId)
    .eq("organization_id", input.companyId)
    .maybeSingle<WhatsappCatalogImportJobRow>();

  if (jobError) {
    throw new Error(`Nao foi possivel carregar a importacao WhatsApp: ${jobError.message}`);
  }

  if (!job) {
    throw new Error("Importacao WhatsApp nao encontrada.");
  }

  const settings = readRecord(job.settings) ?? {};
  const categories = await loadConfiguredCatalogCategories(input.client, input.companyId);

  if (categories.length === 0) {
    throw new Error("Cadastre e salve categorias antes de sincronizar produtos do catalogo WhatsApp.");
  }

  const instance = await requireCatalogWhatsappInstance(
    input.client,
    input.companyId,
    readString(settings.whatsapp_instance_id) ?? input.whatsappInstanceId,
  );
  const token = decryptInstanceToken(instance);
  const agentId = resolveInstanceAgentId(instance) ?? readString(settings.agent_id);

  if (!token) {
    throw new Error("Conecte o WhatsApp antes de importar o catalogo.");
  }

  const catalogJid = normalizeCatalogJid(readString(settings.whatsapp_catalog_jid)) ?? resolveInstanceCatalogJid(instance);
  const catalogJidCandidates = resolveInstanceCatalogJidCandidates(
    instance,
    catalogJid,
    readCatalogJidCandidates(settings.whatsapp_catalog_jid_candidates),
  );

  if (catalogJidCandidates.length === 0) {
    throw new Error("Nao foi possivel identificar o catalogo WhatsApp da instancia conectada.");
  }

  const credentials = await loadUazapiCredentials(input.client);
  const profileProbe = await probeWhatsappBusinessProfileCandidates(credentials, token, catalogJidCandidates, {
    onProbe: async (candidate, probe) => {
      await input.client.from("sales_catalog_import_events").insert({
        import_job_id: input.jobId,
        organization_id: input.companyId,
        level: probe.ok ? "info" : "warning",
        event_type: "sales_catalog_import.whatsapp_profile_probe",
        title: probe.ok ? "Perfil comercial respondeu" : "Perfil comercial nao respondeu",
        summary: probe.ok
          ? `Perfil localizado usando ${candidate.reason}.`
          : `${candidate.reason}: ${probe.error}`,
        payload: {
          ...probe,
          reason: candidate.reason,
        },
      });
    },
  });
  const catalogCandidates = profileProbe.catalogCandidates;

  await input.client.from("sales_catalog_import_events").insert({
    import_job_id: input.jobId,
    organization_id: input.companyId,
    level: "info",
    event_type: "sales_catalog_import.whatsapp_fetch_started",
    title: "Buscando produtos no WhatsApp",
    summary: "Consulta enviada ao provedor WhatsApp. Cada pagina pode levar ate 90 segundos para responder.",
    payload: {
      endpoint: whatsappCatalogListEndpoint,
      catalog_jid: catalogCandidates[0]?.jid,
      catalog_jid_candidate_count: catalogCandidates.length,
      profile_valid_candidate_count: profileProbe.validCandidates.length,
      whatsapp_instance_id: instance.id,
      provider: "uazapi",
      first_page_payload_keys: ["jid"],
      first_page_ignored_keys: ["after", "limit", "count", "page_size"],
      timeout_ms: whatsappCatalogBackgroundPageTimeoutMs,
    },
  });
  const fetched = await fetchWhatsappCatalogPagesWithCandidates(credentials, token, catalogCandidates, {
    timeoutMs: whatsappCatalogBackgroundPageTimeoutMs,
    onCandidateStarted: async (candidate) => {
      await input.client.from("sales_catalog_import_events").insert({
        import_job_id: input.jobId,
        organization_id: input.companyId,
        level: "info",
        event_type: "sales_catalog_import.whatsapp_catalog_jid_attempt",
        title: "Tentando identificador do catalogo",
        summary: `Consulta usando ${candidate.reason}.`,
        payload: {
          endpoint: whatsappCatalogListEndpoint,
          catalog_jid: candidate.jid,
          reason: candidate.reason,
          first_page_payload_keys: ["jid"],
          first_page_ignored_keys: ["after", "limit", "count", "page_size"],
        },
      });
    },
    onRequest: async (request) => {
      await input.client.from("sales_catalog_import_events").insert({
        import_job_id: input.jobId,
        organization_id: input.companyId,
        level: "info",
        event_type: "sales_catalog_import.whatsapp_catalog_list_request",
        title: request.firstPage ? "Primeira pagina solicitada" : `Pagina ${request.page} solicitada`,
        summary: request.firstPage
          ? "Chamada enviada conforme suporte UaZapi: somente jid, sem after, limit, count ou page_size."
          : "Chamada de paginacao enviada com jid e after retornado pelo provedor.",
        payload: {
          endpoint: request.endpoint,
          page: request.page,
          catalog_jid: request.catalogJid,
          request_body_keys: request.bodyKeys,
          first_page: request.firstPage,
          uses_pagination: request.usesPagination,
          timeout_ms: request.timeoutMs,
        },
      });
    },
    onCandidateFailed: async (candidate, error) => {
      await input.client.from("sales_catalog_import_events").insert({
        import_job_id: input.jobId,
        organization_id: input.companyId,
        level: "warning",
        event_type: "sales_catalog_import.whatsapp_catalog_jid_failed",
        title: "Identificador do catalogo nao respondeu",
        summary: `${candidate.reason}: ${error}`,
        payload: {
          endpoint: whatsappCatalogListEndpoint,
          catalog_jid: candidate.jid,
          reason: candidate.reason,
          error,
          first_page_payload_keys: ["jid"],
          support_reproduction_required: isUazapiCatalogTimeoutMessage(error),
        },
      });
    },
    onPage: async (page) => {
      await input.client.from("sales_catalog_import_events").insert({
        import_job_id: input.jobId,
        organization_id: input.companyId,
        level: "info",
        event_type: "sales_catalog_import.whatsapp_page_received",
        title: `Pagina ${page.page} recebida`,
        summary: `${page.productsOnPage} produto(s) nesta pagina; ${page.totalProducts} produto(s) unico(s) ate agora.`,
        payload: {
          page: page.page,
          products_on_page: page.productsOnPage,
          total_products: page.totalProducts,
          has_more: page.hasMore,
        },
      });
    },
  });
  const { drafts, skipped } = buildWhatsappCatalogImportDrafts({
    products: fetched.products,
    catalogJid: fetched.catalogJid,
    whatsappInstanceId: instance.id,
    agentId,
    now: new Date().toISOString(),
    collectionByProduct: await whatsappCollectionByProduct(credentials, token),
    categories,
  });

  if (drafts.length === 0) {
    throw new Error("Nenhum produto valido foi encontrado no catalogo WhatsApp.");
  }
  const activity = await loadCatalogActivityDefaults(input.client, input.companyId, agentId);
  for (const draft of drafts) {
    draft.salesDestination = activity.destination;
    if (activity.destination === "appointment") {
      draft.fulfillment = { ...draft.fulfillment, mode: "service", schedulingRequired: true };
      draft.warnings = draft.warnings.filter(warning => !warning.startsWith("Preco nao encontrado"));
    }
  }


  const importJob = await completeSalesCatalogImportReviewJob({
    client: input.client,
    companyId: input.companyId,
    jobId: input.jobId,
    sourcePlatform: "whatsapp_catalog",
    drafts,
    sourceSummary: `${drafts.length} produto(s) encontrados no catalogo WhatsApp. Escolha a categoria de cada produto antes de publicar.`,
    settings: {
      whatsapp_catalog_jid: fetched.catalogJid,
      whatsapp_catalog_jid_candidates: catalogJidCandidates,
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      provider: "uazapi",
      provider_endpoint: whatsappCatalogListEndpoint,
      pages: fetched.pages,
      has_more: fetched.hasMore,
      provider_product_count: fetched.products.length,
      skipped_count: skipped,
      provider_page_timeout_ms: whatsappCatalogBackgroundPageTimeoutMs,
      provider_first_page_payload_keys: ["jid"],
      provider_first_page_ignored_keys: ["after", "limit", "count", "page_size"],
      configured_categories_snapshot: categories,
    },
    assignedAgentIds: agentId ? [agentId] : [],
    assignedWhatsappInstanceIds: [instance.id],
  });

  await input.client.from("intelligence_events").insert({
    scope: "organization",
    organization_id: input.companyId,
    source_type: "sales_catalog_import",
    source_id: importJob.id,
    event_type: "sales_catalog.whatsapp_import_review_created",
    title: "Catalogo WhatsApp pronto para revisao",
    summary: `${drafts.length} produto(s) aguardando categoria e publicacao.`,
    confidence: 1,
    visibility: "organization",
    tags: ["sales_catalog", "whatsapp_catalog", "whatsapp_agent", "lead_tracking"],
    payload: {
      import_job_id: importJob.id,
      catalog_jid: fetched.catalogJid,
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      imported: drafts.length,
      skipped,
      pages: fetched.pages,
      has_more: fetched.hasMore,
    },
  });

  return {
    importJob,
    imported: drafts.length,
    skipped,
    pages: fetched.pages,
    hasMore: fetched.hasMore,
    catalogJid: fetched.catalogJid,
    whatsappInstanceId: instance.id,
    agentId,
  };
}

export async function exportWhatsappCatalogProducts(input: {
  userId: string;
  companyId: string;
  whatsappInstanceId: string | null;
  itemIds: string[];
  client?: SupabaseClient;
}): Promise<WhatsappCatalogExportResult> {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({ userId: input.userId, companyId: input.companyId, client });
  const itemIds = uniqueStrings(input.itemIds).slice(0, 80);

  if (!input.whatsappInstanceId) {
    throw new Error("Escolha a instancia WhatsApp que recebera os produtos.");
  }

  if (itemIds.length === 0) {
    throw new Error("Escolha ao menos um produto para exportar.");
  }

  const instance = await requireCatalogWhatsappInstance(client, company.id, input.whatsappInstanceId);
  const token = decryptInstanceToken(instance);
  if (!token) throw new Error("Conecte o WhatsApp antes de enviar produtos ao catálogo.");
  const credentials = await loadUazapiCredentials(client);
  const catalogJid = resolveInstanceCatalogJidCandidates(instance)[0]?.jid ?? null;
  const agentId = resolveInstanceAgentId(instance);
  const { data, error } = await client
    .from("intelligence_memory")
    .select("id, organization_id, title, content, metadata, created_at, updated_at")
    .eq("scope", "organization")
    .eq("organization_id", company.id)
    .eq("memory_type", "sales_catalog_item")
    .in("id", itemIds)
    .neq("metadata->>status", "archived")
    .returns<SalesCatalogMemoryRow[]>();

  if (error) {
    throw new Error(`Nao foi possivel carregar os produtos para exportacao: ${error.message}`);
  }

  const rows = data ?? [];
  const saved: Array<{ row: SalesCatalogMemoryRow; metadata: JsonRecord; productId: string; category: string | null }> = [];
  const failures: WhatsappCatalogExportFailure[] = [];
  // Platform rules: a product under "block_all" is never sent to the WhatsApp catalog.
  const compliance = await judgeProductsForCompliance(client, rows.map(mapSalesCatalogItem));

  for (const row of rows) {
    const metadata = readRecord(row.metadata) ?? {};
    const item = mapSalesCatalogItem(row);
    if (compliance.get(row.id)?.action === "block_all") {
      failures.push({ itemId: row.id, title: row.title, reason: "Produto não aceito pela plataforma ConnectyHub." });
      continue;
    }
    // A product imported from (or sent to) another number has another WhatsApp id: only this number's id is ours to edit.
    const sameInstance = (readString(metadata.whatsapp_catalog_instance_id) ?? readString(metadata.source_whatsapp_instance_id)) === instance.id;
    const existingId = sameInstance ? readString(metadata.whatsapp_catalog_id) : null;
    try {
      let keepImageUrls: string[] | null = null;
      const imageSource = catalogImageSource(item);
      if (existingId && catalogJid && (!imageSource || readString(metadata.whatsapp_catalog_image_source) === imageSource)) {
        const info = await callUazapi(credentials, "/business/catalog/info", { method: "POST", token, body: { jid: catalogJid, id: existingId } }).catch(() => null);
        keepImageUrls = readCatalogProductImageUrls(info?.data);
      }
      const { body } = buildWhatsappCatalogSaveBody({ item, existingId, keepImageUrls });
      const response = await callUazapi(credentials, "/business/catalog/save", { method: "POST", token, body, timeoutMs: 45000 });
      const product = readRecord(readRecord(response.data)?.response) ?? readRecord(response.data) ?? {};
      const productId = readString(product.id) ?? existingId;
      if (!productId) throw new Error("O WhatsApp não devolveu o código do produto.");
      saved.push({ row, metadata: { ...metadata, whatsapp_catalog_image_source: imageSource ?? metadata.whatsapp_catalog_image_source ?? null }, productId, category: item.category });
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message.slice(0, 300) : "Falha ao enviar.";
      failures.push({ itemId: row.id, title: row.title, reason });
      await client.from("intelligence_memory").update({ metadata: { ...metadata, whatsapp_catalog_last_error: reason, whatsapp_catalog_last_error_at: new Date().toISOString() } })
        .eq("id", row.id).eq("organization_id", company.id);
    }
  }

  // Category → collection of the WhatsApp catalog. A collection that fails never undoes the products.
  const collectionOf = new Map<string, string | null>();
  let collectionError: string | null = null;
  if (saved.length) {
    try {
      const collections = await listWhatsappCatalogCollections(credentials, token);
      // The live catalog says where each product is: a stored collection id goes stale, since WhatsApp
      // gives the collection a new id on every edit.
      const liveCollectionOf = new Map<string, string>();
      for (const collection of collections) for (const id of collection.productIds) if (!liveCollectionOf.has(id)) liveCollectionOf.set(id, collection.id);
      const plan = planCatalogCollections({
        products: saved.map(entry => ({ productId: entry.productId, category: entry.category, previousCollectionId: liveCollectionOf.get(entry.productId) ?? null })),
        collections,
      });
      const renamed = new Map<string, string>();
      const currentId = (id: string) => renamed.get(id) ?? id;
      const patchCollection = async (collectionId: string, body: Record<string, unknown>) => {
        const response = await callUazapi(credentials, `/business/catalog/collection/${encodeURIComponent(currentId(collectionId))}`, { method: "PATCH", token, body });
        const nextId = readString(readRecord(readRecord(response.data)?.response)?.id);
        if (nextId) renamed.set(collectionId, nextId);
      };
      // Adds first: a collection that gains and loses products is never left empty in between.
      for (const [collectionId, productIds] of plan.add) {
        await patchCollection(collectionId, { add_product_ids: productIds });
        for (const id of productIds) collectionOf.set(id, collectionId);
      }
      for (const [collectionId, productIds] of plan.remove) {
        const collection = collections.find(entry => entry.id === collectionId);
        const remaining = [...(collection?.productIds ?? []), ...(plan.add.get(collectionId) ?? [])].filter(id => !productIds.includes(id));
        // WhatsApp refuses to empty a collection: the last product leaves by deleting it.
        const request = remaining.length
          ? patchCollection(collectionId, { remove_product_ids: productIds })
          : callUazapi(credentials, `/business/catalog/collection/${encodeURIComponent(currentId(collectionId))}`, { method: "DELETE", token });
        await request.catch(() => null);
        for (const id of productIds) collectionOf.set(id, null);
      }
      for (const [id, collectionId] of liveCollectionOf) if (!collectionOf.has(id) && saved.some(entry => entry.productId === id)) collectionOf.set(id, collectionId);
      for (const [id, collectionId] of collectionOf) if (collectionId) collectionOf.set(id, currentId(collectionId));
      for (const created of plan.create) {
        const response = await callUazapi(credentials, "/business/catalog/collection/create", { method: "POST", token, body: { name: created.name, product_ids: created.productIds } });
        const id = readString(readRecord(readRecord(response.data)?.response)?.id);
        for (const productId of created.productIds) collectionOf.set(productId, id);
      }
    } catch (failure) {
      collectionError = failure instanceof Error ? failure.message.slice(0, 300) : "Falha nas coleções.";
    }
  }

  const now = new Date().toISOString();
  const items: ClientSalesCatalogItem[] = [];
  for (const entry of saved) {
    const { whatsapp_catalog_last_error: _error, whatsapp_catalog_last_error_at: _errorAt, ...metadata } = entry.metadata;
    void _error; void _errorAt;
    const updatedMetadata = {
      ...metadata,
      whatsapp_catalog_id: entry.productId,
      whatsapp_catalog_instance_id: instance.id,
      source_whatsapp_instance_id: readString(metadata.source_whatsapp_instance_id) ?? instance.id,
      ...(catalogJid ? { whatsapp_catalog_jid: catalogJid } : {}),
      whatsapp_catalog_hidden: mapSalesCatalogItem(entry.row).status !== "active",
      whatsapp_catalog_synced_at: now,
      whatsapp_catalog_last_action: "save",
      ...(collectionOf.has(entry.productId) ? { whatsapp_collection_id: collectionOf.get(entry.productId) } : {}),
      assigned_agent_ids: mergeStringLists(metadata.assigned_agent_ids ?? metadata.agent_ids, agentId),
      assigned_whatsapp_instance_ids: mergeStringLists(metadata.assigned_whatsapp_instance_ids ?? metadata.whatsapp_instance_ids, instance.id),
      whatsapp_export_targets: upsertWhatsappExportTarget(metadata.whatsapp_export_targets, { whatsappInstanceId: instance.id, agentId, now }),
      whatsapp_catalog_export_requested_at: now,
      whatsapp_catalog_export_requested_by: input.userId,
      whatsapp_catalog_export_provider_supported: true,
      updated_by: input.userId,
    };
    const { data: updated, error: updateError } = await client
      .from("intelligence_memory")
      .update({ metadata: updatedMetadata, updated_at: now })
      .eq("id", entry.row.id)
      .eq("scope", "organization")
      .eq("organization_id", company.id)
      .eq("memory_type", "sales_catalog_item")
      .select("id, organization_id, title, content, metadata, created_at, updated_at")
      .single<SalesCatalogMemoryRow>();
    if (updateError || !updated) throw new Error(updateError?.message ?? "Produto enviado ao WhatsApp, mas não foi possível registrar o vínculo.");
    items.push(mapSalesCatalogItem(updated));
  }

  const skipped = Math.max(0, itemIds.length - rows.length);

  await client.from("intelligence_events").insert({
    scope: "organization",
    organization_id: company.id,
    source_type: "sales_catalog",
    source_id: company.id,
    event_type: "sales_catalog.whatsapp_exported",
    title: "Produtos enviados ao catálogo do WhatsApp",
    summary: `${items.length} enviado(s), ${failures.length} com erro.`,
    confidence: 1,
    visibility: "organization",
    tags: ["sales_catalog", "whatsapp_catalog", "whatsapp_agent"],
    payload: {
      whatsapp_instance_id: instance.id,
      agent_id: agentId,
      item_ids: items.map((item) => item.id),
      failures,
      collection_error: collectionError,
      skipped,
      exported_by: input.userId,
      provider_supported: true,
    },
  });

  return {
    items,
    exported: items.length,
    skipped,
    failures,
    collectionError,
    providerSupported: true,
    whatsappInstanceId: instance.id,
    agentId,
  };
}

/** Removes the product from this number's WhatsApp catalog. The ConnectyHub product stays. */
export async function deleteWhatsappCatalogProduct(input: { userId: string; companyId: string; itemId: string; client?: SupabaseClient }) {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({ userId: input.userId, companyId: input.companyId, client });
  const row = await requireSalesCatalogMemoryRow(client, company.id, input.itemId);
  const metadata = readRecord(row.metadata) ?? {};
  const whatsappCatalogId = readString(metadata.whatsapp_catalog_id);
  if (!whatsappCatalogId) throw new Error("Este produto não está no catálogo do WhatsApp.");
  const instance = await requireCatalogWhatsappInstance(client, company.id,
    readString(metadata.whatsapp_catalog_instance_id) ?? readString(metadata.source_whatsapp_instance_id) ?? firstString(metadata.assigned_whatsapp_instance_ids));
  const token = decryptInstanceToken(instance);
  if (!token) throw new Error("Conecte o WhatsApp antes de remover do catálogo.");
  const credentials = await loadUazapiCredentials(client);
  await callUazapi(credentials, "/business/catalog/delete", { method: "POST", token, body: { id: whatsappCatalogId } });
  const now = new Date().toISOString();
  const {
    whatsapp_catalog_id: _id, whatsapp_catalog_instance_id: _instance, whatsapp_collection_id: _collection, whatsapp_catalog_image_source: _image, ...rest
  } = metadata;
  void _id; void _instance; void _collection; void _image;
  const { data, error } = await client.from("intelligence_memory")
    .update({ metadata: { ...rest, whatsapp_catalog_removed_at: now, whatsapp_catalog_removed_id: whatsappCatalogId, whatsapp_catalog_last_action: "delete" }, updated_at: now })
    .eq("id", row.id).eq("organization_id", company.id)
    .select("id, organization_id, title, content, metadata, created_at, updated_at").single<SalesCatalogMemoryRow>();
  if (error || !data) throw new Error(error?.message ?? "Removido do WhatsApp, mas não foi possível atualizar o produto.");
  await client.from("intelligence_events").insert({
    scope: "organization", organization_id: company.id, source_type: "sales_catalog", source_id: row.id,
    event_type: "sales_catalog.whatsapp_deleted", title: `Produto removido do WhatsApp: ${row.title}`,
    summary: `Produto nativo ${whatsappCatalogId} removido do catálogo do WhatsApp.`, confidence: 1, visibility: "organization",
    tags: ["sales_catalog", "whatsapp_catalog"], payload: { product_id: row.id, whatsapp_catalog_id: whatsappCatalogId, removed_by: input.userId },
  });
  return { item: mapSalesCatalogItem(data) };
}

/** Collections are optional: a catalog without them (or a failure listing them) imports without categories. */
async function whatsappCollectionByProduct(credentials: UazapiCredentials, token: string) {
  const map = new Map<string, string>();
  const collections = await listWhatsappCatalogCollections(credentials, token).catch(() => []);
  for (const collection of collections) for (const id of collection.productIds) if (!map.has(id)) map.set(id, collection.name);
  return map;
}

async function listWhatsappCatalogCollections(credentials: UazapiCredentials, token: string) {
  const collections: Array<{ id: string; name: string; productIds: string[] }> = [];
  let after: string | null = null;
  for (let page = 0; page < 10; page += 1) {
    const response = await callUazapi(credentials, `/business/catalog/collection/list${after ? `?after=${encodeURIComponent(after)}` : ""}`, { method: "GET", token });
    const result = readRecord(readRecord(response.data)?.response) ?? {};
    for (const value of readArray(result.collections) ?? []) {
      const collection = readRecord(value);
      const id = readString(collection?.id), name = readString(collection?.name);
      if (!id || !name) continue;
      collections.push({ id, name, productIds: (readArray(collection?.products) ?? []).map(product => readString(readRecord(product)?.id)).filter((v): v is string => Boolean(v)) });
    }
    after = readString(result.next);
    if (!after) break;
  }
  return collections;
}

function readCatalogProductImageUrls(value: unknown) {
  const root = readRecord(value);
  const product = readRecord(root?.response) ?? root ?? {};
  const urls = (readArray(readRecord(product.media)?.images) ?? [])
    .map(image => readString(readRecord(image)?.original_image_url) ?? readString(readRecord(image)?.request_image_url))
    .filter((url): url is string => Boolean(url && url.startsWith("https://")));
  return urls.length ? urls.slice(0, 10) : null;
}

export async function setWhatsappCatalogVisibility(input: {
  userId: string;
  companyId: string;
  itemId: string;
  visible: boolean;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({ userId: input.userId, companyId: input.companyId, client });
  const row = await requireSalesCatalogMemoryRow(client, company.id, input.itemId);
  const metadata = readRecord(row.metadata) ?? {};
  const whatsappCatalogId = readString(metadata.whatsapp_catalog_id);

  if (!whatsappCatalogId) {
    throw new Error("Este item ainda nao esta vinculado a um produto nativo do WhatsApp.");
  }

  const instance = await requireCatalogWhatsappInstance(
    client,
    company.id,
    readString(metadata.whatsapp_catalog_instance_id) ?? readString(metadata.source_whatsapp_instance_id) ?? firstString(metadata.assigned_whatsapp_instance_ids),
  );
  const token = decryptInstanceToken(instance);

  if (!token) {
    throw new Error("Conecte o WhatsApp antes de sincronizar o catalogo nativo.");
  }

  const credentials = await loadUazapiCredentials(client);
  const path = input.visible ? "/business/catalog/show" : "/business/catalog/hide";
  const provider = await callUazapi(credentials, path, {
    method: "POST",
    token,
    body: { id: whatsappCatalogId },
  });
  const now = new Date().toISOString();
  const updatedMetadata = {
    ...metadata,
    status: input.visible ? "active" : "draft",
    whatsapp_catalog_hidden: !input.visible,
    whatsapp_catalog_synced_at: now,
    whatsapp_catalog_last_action: input.visible ? "show" : "hide",
    whatsapp_catalog_last_provider_status: provider.status,
  };

  const { data, error } = await client
    .from("intelligence_memory")
    .update({
      metadata: updatedMetadata,
      updated_at: now,
    })
    .eq("id", row.id)
    .eq("organization_id", company.id)
    .select("id, organization_id, title, content, metadata, created_at, updated_at")
    .single<SalesCatalogMemoryRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel atualizar o item sincronizado.");
  }

  await client.from("intelligence_events").insert({
    scope: "organization",
    organization_id: company.id,
    source_type: "sales_catalog",
    source_id: row.id,
    event_type: input.visible ? "sales_catalog.whatsapp_shown" : "sales_catalog.whatsapp_hidden",
    title: input.visible ? `Produto exibido no WhatsApp: ${row.title}` : `Produto ocultado no WhatsApp: ${row.title}`,
    summary: `Produto nativo ${whatsappCatalogId} sincronizado com o catalogo de vendas.`,
    confidence: 1,
    visibility: "organization",
    tags: ["sales_catalog", "whatsapp_catalog", "whatsapp_agent", "lead_tracking"],
    payload: {
      product_id: row.id,
      whatsapp_catalog_id: whatsappCatalogId,
      visible: input.visible,
      provider_status: provider.status,
      synced_by: input.userId,
    },
  });

  return {
    item: mapSalesCatalogItem(data),
    providerStatus: provider.status,
  };
}

export async function fetchWhatsappCatalogPages(
  credentials: UazapiCredentials,
  token: string,
  catalogJid: string,
  options?: {
    timeoutMs?: number;
    maxPages?: number;
    onRequest?: (request: WhatsappCatalogListRequestInfo) => Promise<void> | void;
    onPage?: (page: {
      page: number;
      productsOnPage: number;
      totalProducts: number;
      hasMore: boolean;
    }) => Promise<void> | void;
  },
) {
  const productsById = new Map<string, JsonRecord>();
  let after: string | null = null;
  let pages = 0;
  let hasMore = false;

  for (let page = 0; page < (options?.maxPages ?? 6); page += 1) {
    const timeoutMs = options?.timeoutMs ?? whatsappCatalogListPageTimeoutMs;
    const body = buildWhatsappCatalogListPayload(catalogJid, after);
    const requestInfo: WhatsappCatalogListRequestInfo = {
      endpoint: whatsappCatalogListEndpoint,
      page: page + 1,
      catalogJid,
      bodyKeys: Object.keys(body),
      firstPage: !after,
      usesPagination: Boolean(after),
      timeoutMs,
    };
    await options?.onRequest?.(requestInfo);

    const startedAt = Date.now();
    const response = await callUazapi(credentials, whatsappCatalogListEndpoint, {
      method: "POST",
      token,
      body,
      timeoutMs,
    }).catch((error) => {
      throw new Error(formatWhatsappCatalogListError(error, {
        ...requestInfo,
        durationMs: Date.now() - startedAt,
      }));
    });
    const parsed = readCatalogPage(response.data);

    pages += 1;

    for (const product of parsed.products) {
      const productId = readString(product.ID) ?? readString(product.id) ?? readString(product.Id);
      if (productId) {
        productsById.set(productId, product);
      }
    }

    after = parsed.after;
    hasMore = Boolean(after);

    await options?.onPage?.({
      page: pages,
      productsOnPage: parsed.products.length,
      totalProducts: productsById.size,
      hasMore,
    });

    if (!after) {
      break;
    }
  }

  return {
    products: Array.from(productsById.values()),
    pages,
    hasMore,
    catalogJid,
  };
}

async function fetchWhatsappCatalogPagesWithCandidates(
  credentials: UazapiCredentials,
  token: string,
  candidates: WhatsappCatalogJidCandidate[],
  options?: {
    timeoutMs?: number;
    maxPages?: number;
    onCandidateStarted?: (candidate: WhatsappCatalogJidCandidate) => Promise<void> | void;
    onCandidateFailed?: (candidate: WhatsappCatalogJidCandidate, error: string) => Promise<void> | void;
    onRequest?: (request: WhatsappCatalogListRequestInfo) => Promise<void> | void;
    onPage?: (page: {
      page: number;
      productsOnPage: number;
      totalProducts: number;
      hasMore: boolean;
    }) => Promise<void> | void;
  },
) {
  const failures: string[] = [];

  for (const candidate of candidates.slice(0, 4)) {
    await options?.onCandidateStarted?.(candidate);

    try {
      return await fetchWhatsappCatalogPages(credentials, token, candidate.jid, {
        timeoutMs: options?.timeoutMs,
        maxPages: options?.maxPages,
        onRequest: options?.onRequest,
        onPage: options?.onPage,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nao foi possivel listar este catalogo.";
      failures.push(`${candidate.reason}: ${message}`);
      await options?.onCandidateFailed?.(candidate, message);
    }
  }

  throw new Error(
    failures.length > 0
      ? `Nao foi possivel listar o catalogo WhatsApp apos testar os identificadores conhecidos. Ultimo retorno: ${failures.at(-1)}`
      : "Nao foi possivel listar o catalogo WhatsApp: nenhum identificador valido foi encontrado.",
  );
}

async function probeWhatsappBusinessProfileCandidates(
  credentials: UazapiCredentials,
  token: string,
  candidates: WhatsappCatalogJidCandidate[],
  options?: {
    onProbe?: (candidate: WhatsappCatalogJidCandidate, probe: Awaited<ReturnType<typeof inspectWhatsappBusinessProfile>>) => Promise<void> | void;
  },
) {
  const validCandidates: WhatsappCatalogJidCandidate[] = [];

  for (const candidate of candidates.slice(0, 6)) {
    const probe = await inspectWhatsappBusinessProfile(credentials, token, candidate.jid);
    await options?.onProbe?.(candidate, probe);

    if (probe.ok) {
      if (probe.profile_jid) {
        pushCatalogJidCandidate(validCandidates, probe.profile_jid, "jid retornado pelo perfil comercial");
      }

      pushCatalogJidCandidate(validCandidates, candidate.jid, candidate.reason);
    }
  }

  return {
    validCandidates,
    catalogCandidates: validCandidates.length > 0 ? validCandidates : candidates.slice(0, 2),
  };
}

async function inspectWhatsappBusinessProfile(credentials: UazapiCredentials, token: string, catalogJid: string) {
  try {
    const response = await callUazapi(credentials, "/business/get/profile", {
      method: "POST",
      token,
      body: { jid: catalogJid },
      timeoutMs: whatsappBusinessProfileProbeTimeoutMs,
    });
    const root = readRecord(response.data);
    const profile = readRecord(root?.response) ?? readRecord(root?.Profile) ?? root ?? {};
    const categories = readArray(profile.Categories) ?? readArray(profile.categories) ?? [];
    const profileOptions = readRecord(profile.ProfileOptions) ?? readRecord(profile.profileOptions) ?? readRecord(profile.profile_options) ?? {};

    return {
      ok: true,
      status: response.status,
      catalog_jid: catalogJid,
      profile_jid: readString(profile.JID) ?? readString(profile.jid),
      timeout_ms: whatsappBusinessProfileProbeTimeoutMs,
      category_count: categories.length,
      commerce_experience: readString(profileOptions.commerce_experience),
      cart_enabled: readString(profileOptions.cart_enabled),
      has_description: Boolean(readString(profile.Description) ?? readString(profile.description)),
    };
  } catch (error) {
    return {
      ok: false,
      catalog_jid: catalogJid,
      timeout_ms: whatsappBusinessProfileProbeTimeoutMs,
      error: error instanceof Error ? error.message : "Nao foi possivel consultar o perfil comercial da instancia.",
    };
  }
}

export function buildWhatsappCatalogImportDrafts(input: {
  products: JsonRecord[];
  catalogJid: string;
  whatsappInstanceId: string;
  agentId: string | null;
  now: string;
  /** WhatsApp product id → its collection name; used as category when it matches one of the company's categories. */
  collectionByProduct?: Map<string, string>;
  categories?: string[];
}) {
  const drafts: SalesCatalogImportDraft[] = [];
  const configured = new Map((input.categories ?? []).map((category) => [category.trim().toLocaleLowerCase("pt-BR"), category]));
  let skipped = 0;

  for (const product of input.products) {
    const normalized = normalizeWhatsappProduct(product, input.catalogJid, input.now);

    if (!normalized) {
      skipped += 1;
      continue;
    }

    const draft = mapWhatsappProductToImportDraft(normalized, {
      whatsappInstanceId: input.whatsappInstanceId,
      agentId: input.agentId,
      now: input.now,
    });
    const collection = input.collectionByProduct?.get(normalized.productId);
    const category = collection ? configured.get(collection.trim().toLocaleLowerCase("pt-BR")) : undefined;
    drafts.push(category ? { ...draft, category } : draft);
  }

  return { drafts, skipped };
}

function buildWhatsappCatalogListPayload(catalogJid: string, after: string | null) {
  return after ? { jid: catalogJid, after } : { jid: catalogJid };
}

function formatWhatsappCatalogListError(
  error: unknown,
  request: WhatsappCatalogListRequestInfo & { durationMs: number },
) {
  const message = error instanceof Error ? error.message : "Nao foi possivel listar este catalogo.";

  if (request.firstPage && isUazapiCatalogTimeoutMessage(message)) {
    return [
      `UaZapi nao retornou a primeira pagina do catalogo no ${request.endpoint}.`,
      `A chamada foi enviada conforme suporte: somente jid, sem after, limit, count ou page_size.`,
      `O provedor respondeu/estourou timeout apos ${Math.round(request.durationMs / 1000)}s: ${message}`,
      "Reproduza a mesma chamada na documentacao da UaZapi e envie o print do 504 para analise do time deles.",
    ].join(" ");
  }

  if (request.firstPage) {
    return [
      message,
      "Primeira chamada enviada somente com jid, sem after, limit, count ou page_size.",
    ].join(" ");
  }

  return message;
}

function isUazapiCatalogTimeoutMessage(message: string) {
  const normalized = message.toLowerCase();
  return normalized.includes("504")
    || normalized.includes("request timeout")
    || normalized.includes("timed out")
    || normalized.includes("timeout")
    || normalized.includes("demorou");
}

async function loadConfiguredCatalogCategories(client: SupabaseClient, companyId: string) {
  const { data, error } = await client
    .from("intelligence_memory")
    .select("metadata")
    .eq("scope", "organization")
    .eq("organization_id", companyId)
    .eq("memory_type", "sales_catalog_settings")
    .maybeSingle<{ metadata: JsonRecord | null }>();

  if (error) {
    throw new Error(`Nao foi possivel verificar as categorias do catalogo: ${error.message}`);
  }

  return uniqueStrings(
    (readArray(readRecord(data?.metadata)?.categories) ?? [])
      .map((category) => normalizeText(readString(category), 80)),
  );
}

async function requireSalesCatalogMemoryRow(client: SupabaseClient, companyId: string, itemId: string) {
  const { data, error } = await client
    .from("intelligence_memory")
    .select("id, organization_id, title, content, metadata, created_at, updated_at")
    .eq("id", itemId)
    .eq("scope", "organization")
    .eq("organization_id", companyId)
    .eq("memory_type", "sales_catalog_item")
    .maybeSingle<SalesCatalogMemoryRow>();

  if (error) {
    throw new Error(`Nao foi possivel carregar o produto: ${error.message}`);
  }

  if (!data) {
    throw new Error("Produto nao encontrado para esta empresa.");
  }

  return data;
}

async function requireCatalogWhatsappInstance(client: SupabaseClient, companyId: string, whatsappInstanceId?: string | null) {
  if (whatsappInstanceId) {
    const { data, error } = await client
      .from("whatsapp_instances")
      .select("id, organization_id, provider_instance_id, phone_number, display_name, status, instance_token_encrypted, metadata, updated_at")
      .eq("id", whatsappInstanceId)
      .eq("organization_id", companyId)
      .eq("provider", "uazapi")
      .neq("status", "archived")
      .maybeSingle<WhatsappInstanceRow>();

    if (error) {
      throw new Error(`Nao foi possivel carregar a instancia WhatsApp: ${error.message}`);
    }

    if (!data) {
      throw new Error("Instancia WhatsApp nao encontrada para esta empresa.");
    }

    if (data.status !== "connected" || !data.instance_token_encrypted) {
      throw new Error("Escolha uma instancia WhatsApp conectada antes de sincronizar o catalogo.");
    }

    return data;
  }

  const { data, error } = await client
    .from("whatsapp_instances")
    .select("id, organization_id, provider_instance_id, phone_number, display_name, status, instance_token_encrypted, metadata, updated_at")
    .eq("organization_id", companyId)
    .eq("provider", "uazapi")
    .neq("status", "archived")
    .order("status", { ascending: true })
    .order("updated_at", { ascending: false })
    .limit(12)
    .returns<WhatsappInstanceRow[]>();

  if (error) {
    throw new Error(`Nao foi possivel carregar a conexao WhatsApp: ${error.message}`);
  }

  const instances = data ?? [];
  const connected = instances.find((instance) => instance.status === "connected" && instance.instance_token_encrypted);

  if (!connected) {
    throw new Error("Conecte o WhatsApp desta empresa antes de sincronizar o catalogo.");
  }

  return connected;
}

function normalizeWhatsappProduct(product: JsonRecord, catalogJid: string, now: string): NormalizedWhatsappProduct | null {
  const productId = readString(product.ID) ?? readString(product.id) ?? readString(product.Id);
  const title = normalizeText(readString(product.Name) ?? readString(product.name) ?? readString(product.Title), 120);

  if (!productId || !title) {
    return null;
  }

  const description = normalizeText(readString(product.Description) ?? readString(product.description), 1800) ?? "";
  const price = readCatalogPrice(product);
  const currency = readCatalogCurrency(product) ?? "BRL";
  const hidden = readBoolean(product.IsHidden) ?? readBoolean(product.isHidden) ?? readBoolean(product.is_hidden) ?? false;
  const statusInfo = readRecord(product.StatusInfo) ?? readRecord(product.statusInfo) ?? readRecord(product.status_info);
  const catalogStatus = readString(statusInfo?.Status) ?? readString(statusInfo?.status);
  const availability = readString(product.Availability) ?? readString(product.availability) ?? readString(product.product_availability);
  const retailerId = readString(product.RetailerID) ?? readString(product.retailerId) ?? readString(product.retailer_id) ?? readString(product.SKU);
  const url = readString(product.Url) ?? readString(product.URL) ?? readString(product.url);
  const media = readProductImages(product, title, now);

  return {
    productId,
    title,
    description,
    price,
    currency,
    media,
    catalogJid,
    url,
    hidden,
    catalogStatus,
    availability,
    retailerId,
    importedPayload: compactRecord({
      image_fetch_status: readString(product.ImageFetchStatus) ?? readString(product.imageFetchStatus),
      max_available: readNumber(product.MaxAvailable) ?? readNumber(product.maxAvailable) ?? readNumber(product.max_available),
      sale_price: readString(product.SalePrice) ?? readString(product.salePrice) ?? readString(product.sale_price),
      source: readString(product.Source) ?? readString(product.source),
    }),
  };
}

function mapWhatsappProductToImportDraft(
  product: NormalizedWhatsappProduct,
  input: {
    whatsappInstanceId: string;
    agentId: string | null;
    now: string;
  },
): SalesCatalogImportDraft {
  const imageUrls = Array.from(new Set(product.media
    .filter((media) => media.kind === "image")
    .map((media) => media.storageUrl)));
  const imageUrl = imageUrls[0] ?? null;
  const warnings = product.price
    ? []
    : ["Preco nao encontrado no catalogo WhatsApp. Informe o preco antes de publicar."];

  if (product.hidden) {
    warnings.push("Produto esta oculto no catalogo WhatsApp. Revise antes de publicar na loja.");
  }

  return {
    title: product.title,
    description: product.description || null,
    category: null,
    price: product.price,
    currency: product.currency,
    productUrl: product.url,
    imageUrl,
    imageUrls,
    importExternalImage: Boolean(imageUrl),
    attributes: [],
    skus: [
      createDefaultSalesCatalogSku({
        skuCode: product.retailerId ?? product.productId,
        title: product.title,
        price: product.price,
        currency: product.currency,
        stockStatus: product.hidden ? "out_of_stock" : "in_stock",
      }),
    ],
    inventory: {
      ...emptySalesCatalogProductInventory(),
      status: product.hidden ? "out_of_stock" : "in_stock",
    },
    shipping: emptySalesCatalogProductShipping(),
    fulfillment: emptySalesCatalogProductFulfillment(),
    offer: emptySalesCatalogProductOffer(),
    salesDestination: "connectyhub_checkout",
    confidence: product.price ? 0.9 : 0.72,
    warnings,
    sourceEvidence: compactRecord({
      source_platform: "whatsapp_catalog",
      whatsapp_catalog_id: product.productId,
      whatsapp_catalog_jid: product.catalogJid,
      whatsapp_catalog_url: product.url,
      whatsapp_catalog_hidden: product.hidden,
      whatsapp_catalog_status: product.catalogStatus,
      whatsapp_catalog_availability: product.availability,
      whatsapp_catalog_retailer_id: product.retailerId,
      source_whatsapp_instance_id: input.whatsappInstanceId,
      source_agent_id: input.agentId,
      whatsapp_catalog_payload: product.importedPayload,
      whatsapp_catalog_synced_at: input.now,
    }),
  };
}

function readProductImages(product: JsonRecord, title: string, now: string): SalesCatalogMedia[] {
  const media = readRecord(product.media);
  const images = readArray(product.Images) ?? readArray(product.images) ?? readArray(media?.images) ?? [];

  return images
    .map((value, index): SalesCatalogMedia | null => {
      const image = readRecord(value);
      if (!image) return null;

      const storageUrl =
        readString(image.OriginalImageUrl) ??
        readString(image.originalImageUrl) ??
        readString(image.original_image_url) ??
        readString(image.RequestImageUrl) ??
        readString(image.requestImageUrl) ??
        readString(image.request_image_url);

      if (!storageUrl) return null;

      return {
        id: readString(image.ID) ?? readString(image.id) ?? `${createSalesCatalogSlug(title)}-${index + 1}`,
        fileName: `${createSalesCatalogSlug(title)}-${index + 1}.jpg`,
        contentType: "image/jpeg",
        size: 0,
        storageUrl,
        kind: "image",
        createdAt: now,
      };
    })
    .filter((item): item is SalesCatalogMedia => Boolean(item));
}

function readCatalogPage(value: unknown) {
  const root = readRecord(value) ?? {};
  const response = readRecord(root.response) ?? root;
  const products = readArray(response.Products) ?? readArray(response.products) ?? [];
  const paging = readRecord(response.Paging) ?? readRecord(response.paging) ?? {};

  return {
    products: products.map(readRecord).filter((item): item is JsonRecord => Boolean(item)),
    after: readString(paging.After) ?? readString(paging.after) ?? readString(response.next),
  };
}

function readCatalogPrice(product: JsonRecord) {
  const price = readRecord(product.Price) ?? readRecord(product.price);
  const amount = readString(price?.Amount) ?? readString(price?.amount) ?? readString(product.Price) ?? readString(product.price);

  if (!amount) return null;

  const normalized = amount.trim();

  if (/^\d+$/.test(normalized)) {
    // The flat snake_case payload observed in production uses thousandths.
    // Keep the existing cents contract for legacy Price/Amount payloads.
    const flatPrice = product.Price === undefined && !price && readString(product.currency);
    const value = Number(normalized) / (flatPrice ? 1000 : 100);
    if (!Number.isFinite(value) || !Number.isSafeInteger(Number(normalized))) return null;
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return normalized.slice(0, 60);
}

function readCatalogCurrency(product: JsonRecord) {
  const price = readRecord(product.Price) ?? readRecord(product.price);
  return normalizeText(readString(price?.Currency) ?? readString(price?.currency) ?? readString(product.Currency) ?? readString(product.currency), 12);
}

function readCatalogJidCandidates(value: unknown): WhatsappCatalogJidCandidate[] {
  const list = readArray(value) ?? [];
  return list
    .map((item): WhatsappCatalogJidCandidate | null => {
      const record = readRecord(item);
      const jid = normalizeCatalogJid(readString(record?.jid) ?? readString(item));
      if (!jid) return null;

      return {
        jid,
        reason: readString(record?.reason) ?? "identificador salvo anteriormente",
      };
    })
    .filter((item): item is WhatsappCatalogJidCandidate => Boolean(item));
}

function resolveInstanceCatalogJidCandidates(
  instance: WhatsappInstanceRow,
  preferred?: string | null,
  savedCandidates: WhatsappCatalogJidCandidate[] = [],
) {
  const metadata = readRecord(instance.metadata);
  const profile = readRecord(metadata?.profile) ?? readRecord(metadata?.Profile);
  const business = readRecord(metadata?.business) ?? readRecord(metadata?.Business);
  const me = readRecord(metadata?.me) ?? readRecord(metadata?.Me) ?? readRecord(metadata?.user) ?? readRecord(metadata?.User);
  const lastStatusResponse = readRecord(metadata?.last_status_response) ?? readRecord(metadata?.lastStatusResponse);
  const lastStatus = readRecord(lastStatusResponse?.status);
  const lastStatusInstance = readRecord(lastStatusResponse?.instance);
  const lastAvatarResponse = readRecord(metadata?.last_avatar_response) ?? readRecord(metadata?.lastAvatarResponse);
  const lastProfileResponse = readRecord(metadata?.last_profile_response) ?? readRecord(metadata?.lastProfileResponse);
  const lastProfileData = readRecord(lastProfileResponse?.data) ?? readRecord(lastProfileResponse?.response) ?? lastProfileResponse;
  const candidates: WhatsappCatalogJidCandidate[] = [];

  for (const candidate of savedCandidates) {
    pushCatalogJidCandidate(candidates, candidate.jid, candidate.reason);
  }

  pushCatalogJidCandidate(candidates, preferred, "identificador salvo no job");
  pushCatalogJidCandidate(candidates, instance.phone_number, "numero cadastrado da instancia");
  pushCatalogJidCandidate(candidates, readString(metadata?.jid), "jid salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(metadata?.id), "id salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(metadata?.phone_number), "telefone salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(metadata?.phoneNumber), "telefone salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(metadata?.phone), "telefone salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(metadata?.owner), "dono salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(metadata?.number), "numero salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(metadata?.profile_phone), "telefone do perfil salvo nos metadados");
  pushCatalogJidCandidate(candidates, readString(profile?.jid), "jid do perfil comercial");
  pushCatalogJidCandidate(candidates, readString(profile?.phone), "telefone do perfil comercial");
  pushCatalogJidCandidate(candidates, readString(business?.jid), "jid comercial");
  pushCatalogJidCandidate(candidates, readString(business?.phone), "telefone comercial");
  pushCatalogJidCandidate(candidates, readString(me?.jid), "jid da sessao");
  pushCatalogJidCandidate(candidates, readString(me?.id), "id da sessao");
  pushCatalogJidCandidate(candidates, readString(me?.phone), "telefone da sessao");
  pushCatalogJidCandidate(candidates, readString(lastStatus?.jid), "jid retornado pelo status da instancia");
  pushCatalogJidCandidate(candidates, readString(lastStatusInstance?.owner), "dono retornado pelo status da instancia");
  pushCatalogJidCandidate(candidates, readString(lastAvatarResponse?.wa_chatid), "jid retornado pelo avatar da instancia");
  pushCatalogJidCandidate(candidates, readString(lastAvatarResponse?.wa_chatlid), "lid retornado pelo avatar da instancia");
  pushCatalogJidCandidate(candidates, readString(lastProfileData?.JID), "jid retornado pelo perfil salvo");
  pushCatalogJidCandidate(candidates, readString(lastProfileData?.jid), "jid retornado pelo perfil salvo");

  return candidates.slice(0, 6);
}

function pushCatalogJidCandidate(candidates: WhatsappCatalogJidCandidate[], value: string | null | undefined, reason: string) {
  const jid = normalizeCatalogJid(value);
  if (!jid) return;

  for (const variant of buildCatalogJidVariants(jid)) {
    if (candidates.some((candidate) => candidate.jid === variant.jid)) {
      continue;
    }

    candidates.push({
      jid: variant.jid,
      reason: variant.reason ?? reason,
    });
  }
}

function buildCatalogJidVariants(jid: string): Array<{ jid: string; reason?: string | null }> {
  const [user, server = "s.whatsapp.net"] = jid.split("@");
  const digits = user?.replace(/\D/g, "") ?? "";
  const variants: Array<{ jid: string; reason?: string | null }> = [];

  variants.push({ jid });

  if (server === "s.whatsapp.net" && /^55\d{10}$/.test(digits)) {
    variants.push({
      jid: `${digits.slice(0, 4)}9${digits.slice(4)}@${server}`,
      reason: "numero brasileiro com nono digito",
    });
  }

  if (server === "s.whatsapp.net" && /^55\d{11}$/.test(digits) && digits[4] === "9") {
    variants.push({
      jid: `${digits.slice(0, 4)}${digits.slice(5)}@${server}`,
      reason: "numero brasileiro sem nono digito",
    });
  }

  return variants;
}

function resolveInstanceCatalogJid(instance: WhatsappInstanceRow) {
  return resolveInstanceCatalogJidCandidates(instance)[0]?.jid ?? null;
}

function normalizeCatalogJid(value: string | null | undefined) {
  const raw = value?.trim();
  if (!raw) return null;

  if (raw.includes("@")) {
    return raw;
  }

  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return `${digits}@s.whatsapp.net`;
}

function resolveInstanceAgentId(instance: WhatsappInstanceRow) {
  const metadata = readRecord(instance.metadata) ?? {};

  return readString(metadata.agent_id)
    ?? readString(metadata.agentId)
    ?? readString(metadata.whatsapp_agent_id)
    ?? readString(metadata.producer_agent_id)
    ?? firstString(metadata.agent_ids);
}

function upsertWhatsappExportTarget(
  value: unknown,
  input: {
    whatsappInstanceId: string;
    agentId: string | null;
    now: string;
  },
) {
  const targets = new Map<string, JsonRecord>();

  if (Array.isArray(value)) {
    for (const item of value) {
      const record = readRecord(item);
      const instanceId = readString(record?.whatsapp_instance_id) ?? readString(record?.whatsappInstanceId);

      if (!record || !instanceId) {
        continue;
      }

      targets.set(instanceId, {
        whatsapp_instance_id: instanceId,
        agent_id: readString(record.agent_id) ?? readString(record.agentId),
        status: readString(record.status) ?? "pending_provider_support",
        exported_at: readString(record.exported_at) ?? readString(record.exportedAt),
        provider_product_id: readString(record.provider_product_id) ?? readString(record.providerProductId),
      });
    }
  }

  targets.set(input.whatsappInstanceId, {
    whatsapp_instance_id: input.whatsappInstanceId,
    agent_id: input.agentId,
    status: "pending_provider_support",
    exported_at: null,
    provider_product_id: null,
    requested_at: input.now,
  });

  return Array.from(targets.values());
}

function mergeStringLists(value: unknown, next: string | null) {
  const current = Array.isArray(value)
    ? value.map((item) => readString(item)).filter((item): item is string => Boolean(item))
    : [];

  return uniqueStrings([...current, next]);
}

function firstString(value: unknown) {
  if (typeof value === "string") return readString(value);
  if (!Array.isArray(value)) return null;

  for (const item of value) {
    const text = readString(item);
    if (text) return text;
  }

  return null;
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.map((value) => readString(value)).filter((value): value is string => Boolean(value))));
}

function decryptInstanceToken(instance: WhatsappInstanceRow) {
  if (!instance.instance_token_encrypted) return null;

  try {
    return decryptCredentialValue(instance.instance_token_encrypted);
  } catch {
    return null;
  }
}

async function callUazapi(
  credentials: UazapiCredentials,
  path: string,
  options: {
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    token: string;
    timeoutMs?: number;
  },
) {
  const timeoutMs = options.timeoutMs ?? uazapiRequestTimeoutMs;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;

  try {
    response = await fetch(`${credentials.baseUrl}${path}`, {
      method: options.method,
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        token: options.token,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        "O provedor WhatsApp demorou para responder o catalogo. Tente novamente ou use a importacao em etapas quando o catalogo tiver muitos produtos.",
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }

  const data = await readProviderResponse(response);

  if (!response.ok) {
    const providerError = readProviderError(data);
    throw new Error(providerError
      ? `Provedor WhatsApp respondeu ${response.status}: ${providerError}`
      : `Provedor WhatsApp respondeu status ${response.status}.`);
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

async function readProviderResponse(response: Response) {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function readProviderError(value: unknown) {
  if (typeof value === "string") return value.trim() || null;
  const record = readRecord(value);
  return readString(record?.error)
    ?? readString(record?.message)
    ?? readString(readRecord(record?.error)?.message);
}

function compactRecord(record: JsonRecord): JsonRecord {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined && value !== null && value !== ""));
}

function normalizeText(value: string | null | undefined, maxLength: number) {
  const normalized = value?.replace(/\s+/g, " ").trim() ?? "";
  return normalized ? normalized.slice(0, maxLength) : null;
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readBoolean(value: unknown) {
  return typeof value === "boolean" ? value : null;
}

/** WhatsApp review of one catalog product, as WhatsApp reports it (APPROVED, REJECTED, PENDING...). */
export function readWhatsappCatalogReview(product: JsonRecord) {
  const info = readRecord(product.status_info) ?? readRecord(product.StatusInfo) ?? readRecord(product.statusInfo);
  const raw = readString(info?.status) ?? readString(info?.Status);
  const sanctioned = product.is_sanctioned === true || product.IsSanctioned === true;
  if (!raw && !sanctioned) return null;
  const status = sanctioned ? "REJECTED" : String(raw).toUpperCase();
  const canAppeal = info?.can_appeal === true || info?.CanAppeal === true;
  return { status, canAppeal };
}

/**
 * Copies WhatsApp's review status of exported products into each store item (whatsapp_catalog_review),
 * so the client sees which products WhatsApp approved or refused. Read-only on WhatsApp; runs on the
 * Orkesio maintenance cron.
 */
export async function syncWhatsappCatalogReviewStatus(client: SupabaseClient) {
  const { data: items } = await client
    .from("intelligence_memory")
    .select("id, organization_id, title, content, metadata, created_at, updated_at")
    .eq("memory_type", "sales_catalog_item")
    .not("metadata->>whatsapp_catalog_id", "is", null)
    .neq("metadata->>status", "archived")
    .limit(2000);
  const byInstance = new Map<string, SalesCatalogMemoryRow[]>();
  for (const item of (items ?? []) as SalesCatalogMemoryRow[]) {
    const metadata = readRecord(item.metadata) ?? {};
    const instanceId = readString(metadata.whatsapp_catalog_instance_id) ?? readString(metadata.source_whatsapp_instance_id);
    if (!instanceId) continue;
    byInstance.set(instanceId, [...(byInstance.get(instanceId) ?? []), item]);
  }
  if (!byInstance.size) return { instances: 0, updated: 0 };
  const credentials = await loadUazapiCredentials(client);
  let updated = 0;
  for (const [instanceId, rows] of byInstance) {
    const { data: instance } = await client.from("whatsapp_instances")
      .select("id, organization_id, provider_instance_id, phone_number, display_name, status, instance_token_encrypted, metadata, updated_at")
      .eq("id", instanceId).maybeSingle<WhatsappInstanceRow>();
    if (!instance || instance.status !== "connected" || !instance.instance_token_encrypted) continue;
    const token = decryptCredentialValue(instance.instance_token_encrypted);
    if (!token) continue;
    const fetched = await fetchWhatsappCatalogPagesWithCandidates(credentials, token, resolveInstanceCatalogJidCandidates(instance), { maxPages: 10 }).catch(() => null);
    if (!fetched) continue;
    const reviews = new Map<string, ReturnType<typeof readWhatsappCatalogReview>>();
    for (const product of fetched.products) {
      const id = readString(product.ID) ?? readString(product.id) ?? readString(product.Id);
      if (id) reviews.set(id, readWhatsappCatalogReview(product));
    }
    for (const row of rows) {
      const metadata = readRecord(row.metadata) ?? {};
      const productId = readString(metadata.whatsapp_catalog_id);
      if (!productId || !reviews.has(productId)) continue;
      const review = reviews.get(productId);
      const previous = readRecord(metadata.whatsapp_catalog_review);
      if (!review || (previous?.status === review.status && previous?.canAppeal === review.canAppeal)) continue;
      await client.from("intelligence_memory").update({
        metadata: { ...metadata, whatsapp_catalog_review: { ...review, checkedAt: new Date().toISOString() } },
      }).eq("id", row.id).eq("organization_id", row.organization_id);
      updated += 1;
    }
  }
  return { instances: byInstance.size, updated };
}
