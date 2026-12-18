/**
 * Public Meta capability map for API clients.
 *
 * Each family says whether a customer can use it through the ConnectyHub API right now and,
 * when not, why and what to do next. The checks follow the diagnosis order recorded in
 * docs/meta-api-permissoes-e-revisao-2026-12-07.md: implemented here → approved for our app →
 * consented in the customer's token → asset selected → enabled for the project.
 *
 * App Review conferido em 18/12/2026. Permissões do aplicativo e do cliente são independentes.
 */

export type MetaAppReview = "approved" | "in_review" | "testing_only" | "not_requested";
export type MetaAssetKind = "none" | "whatsapp_number" | "facebook_page" | "instagram_account" | "ad_account" | "page_or_instagram";

export type MetaCapabilityFamily = {
  id: string;
  label: string;
  permissions: readonly string[];
  appReview: MetaAppReview;
  /** Public ConnectyHub endpoint prefix once implemented; null while only the panel has it. */
  endpoint: string | null;
  asset: MetaAssetKind;
};

export const metaCapabilityFamilies: readonly MetaCapabilityFamily[] = [
  { id: "connections", label: "Conexão de contas Meta e links de conexão", permissions: [], appReview: "approved", endpoint: "/api/v1/meta/connections", asset: "none" },
  { id: "whatsapp_messaging", label: "WhatsApp oficial: mensagens, modelos, mídia e códigos", permissions: ["whatsapp_business_messaging", "whatsapp_business_management"], appReview: "approved", endpoint: "/api/v1/whatsapp", asset: "whatsapp_number" },
  { id: "whatsapp_campaigns", label: "WhatsApp oficial: campanhas, listas, descadastros e qualidade do número", permissions: ["whatsapp_business_messaging", "whatsapp_business_management"], appReview: "approved", endpoint: "/api/v1/meta/whatsapp/campaigns", asset: "whatsapp_number" },
  { id: "inbox", label: "Caixa de entrada: Messenger e Instagram Direct", permissions: ["pages_messaging", "instagram_manage_messages", "pages_manage_metadata"], appReview: "approved", endpoint: "/api/v1/meta/conversations", asset: "page_or_instagram" },
  { id: "comments", label: "Comentários do Facebook e do Instagram", permissions: ["pages_read_user_content", "pages_manage_engagement", "instagram_manage_comments"], appReview: "approved", endpoint: "/api/v1/meta/posts", asset: "page_or_instagram" },
  { id: "publishing", label: "Publicação e calendário no Facebook e no Instagram", permissions: ["pages_manage_posts", "instagram_content_publish"], appReview: "approved", endpoint: "/api/v1/meta/publishing/posts", asset: "page_or_instagram" },
  { id: "organic_insights", label: "Métricas orgânicas de página, perfil e posts", permissions: ["read_insights", "instagram_manage_insights"], appReview: "approved", endpoint: "/api/v1/meta/insights", asset: "page_or_instagram" },
  { id: "lead_ads", label: "Leads de anúncios", permissions: ["leads_retrieval", "pages_manage_metadata", "pages_manage_ads"], appReview: "approved", endpoint: "/api/v1/meta/lead-forms", asset: "facebook_page" },
  { id: "pixel_conversions", label: "Pixel e API de Conversões do site", permissions: ["ads_read", "ads_management"], appReview: "approved", endpoint: "/api/v1/meta/pixel/events", asset: "ad_account" },
  { id: "ads_read", label: "Anúncios: contas, campanhas e relatórios", permissions: ["ads_read"], appReview: "approved", endpoint: "/api/v1/meta/ads/report", asset: "ad_account" },
  { id: "ads_manage", label: "Anúncios: criar em pausa, enviar mídia e controlar orçamento", permissions: ["ads_management"], appReview: "approved", endpoint: "/api/v1/meta/ads/campaigns", asset: "ad_account" },
  { id: "whatsapp_conversion_events", label: "Eventos de conversão do WhatsApp", permissions: ["whatsapp_business_manage_events"], appReview: "testing_only", endpoint: "/api/v1/meta/whatsapp/conversion-events", asset: "whatsapp_number" },
  { id: "catalog", label: "Catálogo de produtos", permissions: ["catalog_management"], appReview: "testing_only", endpoint: "/api/v1/meta/catalogs", asset: "whatsapp_number" },
];

export type MetaCapabilityStatus =
  | "available"
  | "meta_review_pending"
  | "meta_not_requested"
  | "authorization_missing"
  | "asset_missing"
  | "project_disabled"
  | "admin_disabled"
  | "coming_soon";

export type MetaCapability = {
  id: string;
  label: string;
  supported: boolean;
  available: boolean;
  status: MetaCapabilityStatus;
  reason: string | null;
  next_action: string | null;
  endpoint: string | null;
  missing_permissions?: string[];
  networks?: string[];
  network_access?: ReturnType<typeof insightAccess>;
};

export type MetaCapabilityInput = {
  /** Meta OAuth connection of the company (pages, Instagram, ads). Null when never connected. */
  oauth: {
    connected: boolean;
    grantedPermissions: readonly string[];
    facebookPageId: string | null;
    instagramBusinessId: string | null;
    adAccountId: string | null;
  } | null;
  /** WhatsApp numbers this API project is allowed to use. */
  whatsappGrantCount: number;
  /** Official API project enabled by the administration. */
  officialProjectEnabled: boolean;
  /** Administration controls: global switch and families turned off for this project. */
  metaApiEnabled?: boolean;
  disabledFamilies?: readonly string[];
};

const reviewMessages: Record<Exclude<MetaAppReview, "approved">, { status: MetaCapabilityStatus; reason: string; next: string }> = {
  in_review: { status: "meta_review_pending", reason: "Permissão em análise pela Meta.", next: "Aguarde: o recurso é liberado automaticamente quando a Meta aprovar." },
  testing_only: { status: "meta_review_pending", reason: "Permissão liberada pela Meta apenas para testes.", next: "Aguarde a liberação definitiva pela Meta." },
  not_requested: { status: "meta_not_requested", reason: "Recurso ainda não solicitado à Meta.", next: "Fale com o suporte ConnectyHub se precisar deste recurso." },
};

function hasAsset(kind: MetaAssetKind, input: MetaCapabilityInput) {
  if (kind === "none") return true;
  if (kind === "whatsapp_number") return input.whatsappGrantCount > 0;
  const oauth = input.oauth;
  if (!oauth) return false;
  if (kind === "facebook_page") return Boolean(oauth.facebookPageId);
  if (kind === "instagram_account") return Boolean(oauth.instagramBusinessId);
  if (kind === "ad_account") return Boolean(oauth.adAccountId);
  return Boolean(oauth.facebookPageId || oauth.instagramBusinessId);
}

const assetActions: Record<MetaAssetKind, string> = {
  none: "",
  whatsapp_number: "Vincule um número WhatsApp a este projeto em Desenvolvedores › API oficial.",
  facebook_page: "Escolha uma página do Facebook em Contas conectadas › Meta.",
  instagram_account: "Escolha uma conta do Instagram em Contas conectadas › Meta.",
  ad_account: "Escolha uma conta de anúncios em Contas conectadas › Meta.",
  page_or_instagram: "Escolha uma página do Facebook ou conta do Instagram em Contas conectadas › Meta.",
};

function result(family: MetaCapabilityFamily, status: MetaCapabilityStatus, reason: string | null, next: string | null, extra: Partial<MetaCapability> = {}): MetaCapability {
  return {
    id: family.id,
    label: family.label,
    supported: family.endpoint !== null,
    available: status === "available",
    status,
    reason,
    next_action: next,
    endpoint: family.endpoint,
    ...extra,
  };
}

/** Only consent and selection. Plan, key and project are enforced separately. */
export function insightAccess(oauth: MetaCapabilityInput["oauth"]) {
  function status(permission: string, asset?: string | null) {
    if (!oauth?.connected || !oauth.grantedPermissions.includes(permission)) return "authorization_missing";
    return asset ? "available" : "asset_missing";
  }
  return {
    facebook: status("read_insights", oauth?.facebookPageId),
    instagram: status("instagram_manage_insights", oauth?.instagramBusinessId),
  } as const;
}

export function evaluateMetaCapability(family: MetaCapabilityFamily, input: MetaCapabilityInput): MetaCapability {
  if (input.metaApiEnabled === false || input.disabledFamilies?.includes(family.id)) {
    return result(family, "admin_disabled", "Recurso desligado pela administração da ConnectyHub para este projeto.", "Fale com o suporte ConnectyHub para liberar.");
  }
  if (family.appReview !== "approved") {
    const review = reviewMessages[family.appReview];
    return result(family, review.status, review.reason, review.next);
  }

  const access = family.id === "organic_insights" ? insightAccess(input.oauth) : undefined;
  const diagnostics = access ? { network_access: access } : {};
  // WhatsApp runs on the platform's Cloud API connection; consent lives in the number grant.
  if (family.asset !== "whatsapp_number" && family.asset !== "none") {
    if (!input.oauth?.connected) {
      return result(family, "authorization_missing", "A empresa ainda não conectou a Meta.", "Conecte a Meta em Contas conectadas e autorize as permissões pedidas.", diagnostics);
    }
    const granted = new Set(input.oauth.grantedPermissions);
    const missing = family.permissions.filter((permission) => !granted.has(permission));
    const oneNetwork = access && Object.values(access).includes("available");
    if (missing.length && !oneNetwork && (!access || hasAsset(family.asset,input))) {
      return result(family, "authorization_missing", "A conexão Meta não inclui todas as permissões deste recurso.", "Reconecte a Meta em Contas conectadas e aceite todas as permissões.", { ...diagnostics, missing_permissions: missing });
    }
  }

  if (!hasAsset(family.asset, input)) {
    return result(family, "asset_missing", "Nenhuma conta compatível foi escolhida para este recurso.", assetActions[family.asset], diagnostics);
  }

  if (!input.officialProjectEnabled) {
    return result(family, "project_disabled", "A API oficial ainda não foi habilitada para este projeto.", "Peça a habilitação ao suporte ConnectyHub.");
  }

  if (family.endpoint === null) {
    return result(family, "coming_soon", "Recurso pronto do lado da Meta; o acesso pela API ConnectyHub está em desenvolvimento.", "Use pelo painel enquanto isso.");
  }

  if (access) {
    const networks = Object.entries(access).filter(([, state]) => state === "available").map(([network]) => network);
    return result(family, "available", null, null, { networks, ...diagnostics });
  }
  return result(family, "available", null, null);
}

export function evaluateMetaCapabilities(input: MetaCapabilityInput) {
  return metaCapabilityFamilies.map((family) => evaluateMetaCapability(family, input));
}

/** Assets of the company that a family may act on; a key never chooses another company's asset. */
export function allowedMetaAssets(input: MetaCapabilityInput, kind: Exclude<MetaAssetKind, "whatsapp_number" | "none">) {
  const oauth = input.oauth;
  if (!oauth) return [];
  const page = oauth.facebookPageId, instagram = oauth.instagramBusinessId, ads = oauth.adAccountId;
  const list = kind === "facebook_page" ? [page] : kind === "instagram_account" ? [instagram] : kind === "ad_account" ? [ads] : [page, instagram];
  return list.filter((id): id is string => Boolean(id));
}
