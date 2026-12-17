export type PlanFeatureEntitlement = {
  allowed: boolean;
  featureCode: PlanFeatureCode;
  minimumPlanCode: CommercialPlanCode;
  minimumPlanLabel: string;
  requiredPlanCodes: string[];
  reason: "allowed" | "trial_active" | "plan_required" | "billing_blocked";
  title: string;
  description: string;
  upgradeLabel: string;
};

export type CommercialPlanCode = "trial" | "starter" | "pro" | "scale";

export type PlanFeatureCode =
  | "whatsapp_core"
  | "whatsapp_campaigns"
  | "whatsapp_groups_channels"
  | "meta_social_inbox"
  | "meta_comment_to_direct"
  | "social_publishing"
  | "meta_organic_insights"
  | "meta_ads_analytics"
  | "google_ads_analytics"
  | "ai_traffic_manager"
  | "connectyhub_api"
  | "llm_api"
  | "voice_api";

export type BillingAccessStateLike =
  | "trial_active"
  | "trial_low_credits"
  | "trial_no_credits"
  | "trial_expired"
  | "paid_active"
  | "paid_no_credits"
  | "paid_expired"
  | "inactive";

export type PlanEntitlementInput = {
  planCode?: string | null;
  organizationStatus?: string | null;
  billingState?: BillingAccessStateLike | null;
  isPlatformAdmin?: boolean | null;
  featureOverrides?: Partial<Record<PlanFeatureCode, boolean>>;
};

export type PlanFeatureDefinition = {
  code: PlanFeatureCode;
  name: string;
  minimumPlanCode: Exclude<CommercialPlanCode, "trial">;
  minimumPlanLabel: string;
  allowedTitle: string;
  allowedDescription: string;
  blockedTitle: string;
  blockedDescription: string;
};

const paidPlanRank: Record<Exclude<CommercialPlanCode, "trial">, number> = {
  starter: 1,
  pro: 2,
  scale: 3,
};

// Decisão de 12/10/2026: recursos em todos os planos; segmentação comercial será revista depois.
// 30/11/2026: contratos personalizados não retiram recursos incluídos no plano.
// Manter bloqueios de conta, saldo, papéis e autorizações externas.
export const planFeatureDefinitions: Record<PlanFeatureCode, PlanFeatureDefinition> = {
  voice_api: {
    code: "voice_api", name: "Voz", minimumPlanCode: "starter", minimumPlanLabel: "Start",
    allowedTitle: "Voz disponível", allowedDescription: "Crie áudios no Estúdio ou pela API com os créditos da sua conta.",
    blockedTitle: "Ative o acesso a Voz", blockedDescription: "Disponível no teste válido e em todos os planos ativos, sem exigir agente.",
  },
  llm_api: {
    code: "llm_api", name: "API de AI", minimumPlanCode: "starter", minimumPlanLabel: "Start",
    allowedTitle: "API de AI disponível", allowedDescription: "Use seus créditos ConnectyHub em projetos externos, com chaves e limites por projeto.",
    blockedTitle: "Ative seu acesso à API de AI", blockedDescription: "Disponível no teste válido e em todos os planos ativos, usando o saldo da conta.",
  },
  whatsapp_core: {
    code: "whatsapp_core",
    name: "Atendimento WhatsApp",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "WhatsApp liberado",
    allowedDescription: "Atendimento por WhatsApp, agente IA, leads e conversas ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  whatsapp_campaigns: {
    code: "whatsapp_campaigns",
    name: "Campanhas WhatsApp",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Campanhas WhatsApp liberadas",
    allowedDescription: "Campanhas e automacoes ligadas ao WhatsApp ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  whatsapp_groups_channels: {
    code: "whatsapp_groups_channels",
    name: "Grupos e canais WhatsApp",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Grupos e canais WhatsApp liberados",
    allowedDescription: "Operacao de grupos, canais, respostas e campanhas de WhatsApp fica disponivel neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  meta_social_inbox: {
    code: "meta_social_inbox",
    name: "Instagram Direct e Messenger",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Meta Social liberado",
    allowedDescription: "Instagram Direct e Facebook Messenger estao disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  meta_comment_to_direct: {
    code: "meta_comment_to_direct",
    name: "Comentario para Direct",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Comentario para Direct liberado",
    allowedDescription: "Campanhas que respondem comentario e enviam Direct/Messenger ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  social_publishing: {
    code: "social_publishing", name: "Publicações nas redes sociais",
    minimumPlanCode: "starter", minimumPlanLabel: "Start",
    allowedTitle: "Publicações incluídas",
    allowedDescription: "Publique e agende conteúdo nos perfis conectados e autorizados.",
    blockedTitle: "Ative o acesso a Publicações",
    blockedDescription: "Disponível no teste válido e nos planos Start, Pro e Scale.",
  },
  meta_organic_insights: {
    code: "meta_organic_insights",
    name: "Organico Meta",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Organico Meta liberado",
    allowedDescription: "Publicacoes, posts, leitura organica e preparacao de campanhas Meta ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  meta_ads_analytics: {
    code: "meta_ads_analytics",
    name: "Meta Ads e analise de trafego",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Meta Ads liberado",
    allowedDescription: "Analise de campanhas, pixel, anuncios e recomendacoes de trafego Meta ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  google_ads_analytics: {
    code: "google_ads_analytics",
    name: "Google Ads e analise de trafego",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Google Ads liberado",
    allowedDescription: "Analise de campanhas, tags, conversoes e recomendacoes de trafego Google ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  ai_traffic_manager: {
    code: "ai_traffic_manager",
    name: "Gestor de trafego IA",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "Gestor de trafego IA liberado",
    allowedDescription: "Diagnosticos e recomendacoes com IA para trafego pago ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
  connectyhub_api: {
    code: "connectyhub_api",
    name: "API WhatsApp",
    minimumPlanCode: "starter",
    minimumPlanLabel: "Start",
    allowedTitle: "API WhatsApp liberada",
    allowedDescription: "Chaves, webhooks, instancias e chamadas da API WhatsApp ficam disponiveis neste plano.",
    blockedTitle: "Ative seu acesso",
    blockedDescription: "Disponível em todos os planos ativos. Conexões, permissões e créditos continuam necessários conforme o recurso.",
  },
};

export function resolvePlanFeatureEntitlement(
  featureCode: PlanFeatureCode,
  input: PlanEntitlementInput,
): PlanFeatureEntitlement {
  const feature = planFeatureDefinitions[featureCode];
  const planCode = normalizePlanCode(input.planCode);
  const organizationStatus = normalizePlanCode(input.organizationStatus);
  // Every customer receives the features included in their plan. Historical
  // custom exclusions cannot subtract them; explicit grants can add features.
  // Account/billing checks and each company's provider consent still apply.
  const planAllowsFeature = isPlanAllowed(planCode, feature);
  const featureEnabled = planAllowsFeature || input.featureOverrides?.[featureCode] === true;

  if (input.isPlatformAdmin || planCode === "internal" || organizationStatus === "internal") {
    return allowedEntitlement(feature, "allowed");
  }

  if (input.billingState) {
    if (input.billingState === "trial_active" || input.billingState === "trial_low_credits" || (input.billingState === "trial_no_credits" && featureCode !== "ai_traffic_manager")) {
      return allowedEntitlement(feature, "trial_active");
    }

    if (input.billingState !== "paid_active" && !(input.billingState === "paid_no_credits" && featureCode !== "ai_traffic_manager")) {
      return blockedEntitlement(feature, "billing_blocked");
    }

    return featureEnabled
      ? allowedEntitlement(feature, "allowed")
      : blockedEntitlement(feature, "plan_required");
  }

  if (planCode === "trial" && !isBlockedTrialStatus(organizationStatus)) {
    return allowedEntitlement(feature, "trial_active");
  }

  if (featureEnabled && !isBlockedPaidStatus(organizationStatus)) {
    return allowedEntitlement(feature, "allowed");
  }

  return blockedEntitlement(feature, "plan_required");
}

export function resolvePlanEntitlements(input: PlanEntitlementInput): Record<PlanFeatureCode, PlanFeatureEntitlement> {
  return (Object.keys(planFeatureDefinitions) as PlanFeatureCode[]).reduce((entitlements, featureCode) => {
    entitlements[featureCode] = resolvePlanFeatureEntitlement(featureCode, input);
    return entitlements;
  }, {} as Record<PlanFeatureCode, PlanFeatureEntitlement>);
}

/** Google includes its traffic assistant; metering and account restrictions remain. */
export function resolveTrafficManagerEntitlement(platform: "google" | "meta", input: PlanEntitlementInput) {
  return resolvePlanFeatureEntitlement("ai_traffic_manager", platform === "google" ? {
    ...input,
    featureOverrides: {
      ...input.featureOverrides,
      ai_traffic_manager: resolvePlanFeatureEntitlement("google_ads_analytics", input).allowed,
    },
  } : input);
}

export function getPlanFeatureDefinition(featureCode: PlanFeatureCode) {
  return planFeatureDefinitions[featureCode];
}

export function resolveMetaSocialChannelsEntitlement(input: PlanEntitlementInput): PlanFeatureEntitlement {
  return resolvePlanFeatureEntitlement("meta_social_inbox", input);
}

export function resolveConnectyhubApiEntitlement(input: PlanEntitlementInput): PlanFeatureEntitlement {
  return resolvePlanFeatureEntitlement("connectyhub_api", input);
}

export function hasEnabledMetaSocialChannels(config: unknown) {
  const record = readRecord(config);
  const channels = readRecord(record?.channels);

  return [
    "instagram_direct",
    "instagram_comments",
    "facebook_messenger",
    "facebook_comments",
  ].some((channelId) => readRecord(channels?.[channelId])?.enabled === true);
}

function allowedEntitlement(
  feature: PlanFeatureDefinition,
  reason: "allowed" | "trial_active",
): PlanFeatureEntitlement {
  return {
    allowed: true,
    featureCode: feature.code,
    minimumPlanCode: feature.minimumPlanCode,
    minimumPlanLabel: feature.minimumPlanLabel,
    requiredPlanCodes: requiredPlanCodesFor(feature.minimumPlanCode),
    reason,
    title: reason === "trial_active" ? "Liberado no teste gratis" : feature.allowedTitle,
    description: reason === "trial_active"
      ? `Durante os 7 dias de teste, ${feature.name} fica liberado para validar a operacao.`
      : feature.allowedDescription,
    upgradeLabel: "Ver planos",
  };
}

function blockedEntitlement(
  feature: PlanFeatureDefinition,
  reason: "plan_required" | "billing_blocked",
): PlanFeatureEntitlement {
  return {
    allowed: false,
    featureCode: feature.code,
    minimumPlanCode: feature.minimumPlanCode,
    minimumPlanLabel: feature.minimumPlanLabel,
    requiredPlanCodes: requiredPlanCodesFor(feature.minimumPlanCode),
    reason,
    title: reason === "billing_blocked" ? "Assinatura sem acesso ativo" : feature.blockedTitle,
    description: reason === "billing_blocked"
      ? "Regularize a assinatura ou os creditos para liberar este recurso novamente."
      : feature.blockedDescription,
    upgradeLabel: `Upgrade para ${feature.minimumPlanLabel}`,
  };
}

function normalizePlanCode(value: string | null | undefined) {
  const normalized = (value ?? "").trim().toLowerCase();

  if (normalized === "start") {
    return "starter";
  }

  return normalized;
}

function isPlanAllowed(planCode: string, feature: PlanFeatureDefinition) {
  if (!isPaidPlanCode(planCode)) {
    return false;
  }

  return paidPlanRank[planCode] >= paidPlanRank[feature.minimumPlanCode];
}

function isPaidPlanCode(planCode: string): planCode is Exclude<CommercialPlanCode, "trial"> {
  return planCode === "starter" || planCode === "pro" || planCode === "scale";
}

function requiredPlanCodesFor(minimumPlanCode: Exclude<CommercialPlanCode, "trial">) {
  return (Object.keys(paidPlanRank) as Exclude<CommercialPlanCode, "trial">[])
    .filter((planCode) => paidPlanRank[planCode] >= paidPlanRank[minimumPlanCode]);
}

function isBlockedPaidStatus(status: string) {
  return [
    "expired",
    "past_due",
    "cancelled",
    "canceled",
    "inactive",
    "suspended",
    "paused",
    "pending",
    "payment_pending",
    "incomplete",
  ].includes(status);
}

function isBlockedTrialStatus(status: string) {
  return [
    "trial_expired",
    "trial_no_credits",
    "expired",
    "inactive",
    "suspended",
  ].includes(status);
}

function readRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
