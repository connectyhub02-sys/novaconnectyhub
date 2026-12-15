import type { FoodCompositionPolicy } from "./food-composition";
import type { SalesCatalogOperationHours } from "./operation-hours";
import type { SalesCatalogCategoryIconId } from "./category-icons";

export type SalesCatalogItemStatus = "active" | "draft" | "archived";
export type SalesCatalogMediaKind = "image" | "video" | "document";
export type SalesCatalogSource = "manual" | "whatsapp_catalog";
export type SalesCatalogSalesDestination = "connectyhub_checkout" | "external_site" | "appointment" | "manual_handoff";
export type SalesCatalogWhatsappExportStatus = "linked" | "pending_provider_support" | "exported" | "failed";
export type SalesCatalogBusinessType = "simple" | "fashion" | "physical" | "services" | "digital" | "food";
export type SalesCatalogShippingProfile = "default" | "free" | "custom";
export type SalesCatalogShippingProvider = "correios" | "carrier";
export type SalesCatalogPaymentMethodId = "pix" | "card_link" | "boleto" | "cash_on_delivery" | "manual";
export type SalesCatalogReservationPolicy = "after_payment" | "before_payment" | "manual_approval";
export type SalesCatalogLeadDataField = "name" | "phone" | "cep" | "address" | "cpf_cnpj" | "email";
export type SalesCatalogStockStatus = "in_stock" | "out_of_stock" | "on_backorder";
export type SalesCatalogFulfillmentMode = "physical" | "digital" | "service" | "subscription";
export type SalesCatalogOrderStatus = "draft" | "pending_payment" | "paid" | "in_preparation" | "shipped" | "delivered" | "cancelled" | "needs_human";
export type SalesCatalogPaymentStatus = "pending" | "proof_sent" | "confirmed" | "failed" | "refunded";
export type SalesCatalogFulfillmentStatus = "pending" | "scheduled" | "in_progress" | "fulfilled" | "cancelled";
export type SalesCatalogSkuStatus = "active" | "draft" | "archived";
export type SalesCatalogBillingCycle = "one_time" | "recurring";
export type SalesCatalogBillingInterval = "week" | "month" | "quarter" | "year";
export type SalesCatalogPaymentProvider = "mercado_pago" | "pagbank" | "asaas";
export type SalesCatalogPaymentIntegrationStatus = "pending" | "connected" | "disabled" | "error";
export type SalesCatalogPaymentIntegrationMode = "production" | "sandbox";
export type SalesCatalogPaymentSessionMethod = "pix" | "card" | "checkout_link";
export type SalesCatalogPaymentSessionStatus = "created" | "pending" | "approved" | "rejected" | "cancelled" | "expired" | "refunded" | "error";
export type SalesCatalogPagBankPaymentMethod = "pix" | "credit_card" | "debit_card" | "boleto";
export type SalesCatalogAsaasPaymentMethod = "pix" | "credit_card" | "boleto";
export type SalesCatalogProductOriginType = "client" | "connectyhub" | "external_provider";
export type SalesCatalogCommercialFlowType = "client_direct" | "connectyhub_resale" | "connectyhub_direct" | "external_marketplace";
export type SalesCatalogRevenueOwnerType = "client" | "connectyhub" | "split" | "external_provider";
export type SalesCatalogCommissionPolicyType = "none" | "percentage" | "fixed" | "custom";
export type SalesCatalogCommerceAgentMode = "observer" | "assistant" | "active_seller";
export type SalesCatalogCommerceAgentSurface = "store" | "product" | "cart" | "checkout";
export type SalesCatalogCommerceAgentVerticalPlaybook =
  | "generic"
  | "food"
  | "fashion"
  | "beauty"
  | "real_estate"
  | "services"
  | "digital"
  | "physical";
export type SalesCatalogStorefrontFontPreset =
  | "system"
  | "inter"
  | "montserrat"
  | "poppins"
  | "manrope"
  | "sora"
  | "oswald"
  | "bebas-neue"
  | "playfair";

export const salesCatalogStorefrontFontPresetOptions: Array<{
  id: SalesCatalogStorefrontFontPreset;
  label: string;
  family: string;
}> = [
  { id: "system", label: "Padrao limpo", family: "var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "inter", label: "Inter", family: "'Inter', var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "montserrat", label: "Montserrat", family: "'Montserrat', var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "poppins", label: "Poppins", family: "'Poppins', var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "manrope", label: "Manrope", family: "'Manrope', var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "sora", label: "Sora", family: "'Sora', var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "oswald", label: "Oswald", family: "'Oswald', var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "bebas-neue", label: "Bebas Neue", family: "'Bebas Neue', var(--font-sans), ui-sans-serif, system-ui, sans-serif" },
  { id: "playfair", label: "Playfair Display", family: "'Playfair Display', ui-serif, Georgia, serif" },
];

const salesCatalogStorefrontFontPresetIds = new Set<SalesCatalogStorefrontFontPreset>(
  salesCatalogStorefrontFontPresetOptions.map((option) => option.id),
);

export function normalizeSalesCatalogStorefrontFontPreset(value: unknown): SalesCatalogStorefrontFontPreset | null {
  if (typeof value !== "string") return null;

  const normalized = value.trim().toLowerCase() as SalesCatalogStorefrontFontPreset;
  return salesCatalogStorefrontFontPresetIds.has(normalized) ? normalized : null;
}

export function resolveSalesCatalogStorefrontFontFamily(value: unknown) {
  const preset = normalizeSalesCatalogStorefrontFontPreset(value) ?? "system";
  return salesCatalogStorefrontFontPresetOptions.find((option) => option.id === preset)?.family
    ?? salesCatalogStorefrontFontPresetOptions[0]!.family;
}

export type SalesCatalogAttribute = {
  id: string;
  name: string;
  values: string[];
  required: boolean;
};

export type SalesCatalogItemAttribute = {
  id: string;
  name: string;
  values: string[];
};

export type SalesCatalogPaymentMethod = {
  id: SalesCatalogPaymentMethodId;
  label: string;
  enabled: boolean;
  instructions: string | null;
  requiresProof: boolean;
};

export type SalesCatalogPagBankSettings = {
  enabledMethods: SalesCatalogPagBankPaymentMethod[];
  maxInstallments: number;
  interestFreeInstallments: number;
  softDescriptor: string | null;
  pixExpirationMinutes: number;
  checkoutExpirationMinutes: number;
  allowBuyerEdit: boolean;
  recurringEnabled: boolean;
};

export type SalesCatalogAsaasSettings = {
  enabledMethods: SalesCatalogAsaasPaymentMethod[];
  maxInstallments: number;
  interestFreeInstallments: number;
  softDescriptor: string | null;
  pixExpirationDays: number;
  checkoutExpirationMinutes: number;
  boletoDueDays: number;
  boletoAutoCancelDays: number;
  allowBuyerEdit: boolean;
  recurringEnabled: boolean;
};

export type SalesCatalogOrderPolicy = {
  operations?: SalesCatalogOperationHours;
  minimumOrderValue: string | null;
  reservationPolicy: SalesCatalogReservationPolicy;
  allowOrderWithoutPayment: boolean;
  requireHumanConfirmation: boolean;
  askCepBeforeQuote: boolean;
  abandonedCartMinutes: number | null;
  followUpDays: number | null;
};

export type SalesCatalogLeadDataPolicy = {
  requiredFields: SalesCatalogLeadDataField[];
  consentMessage: string | null;
  retentionDays: number | null;
};

export type SalesCatalogWhatsAppMessageTemplates = {
  orderSummary: string;
  paymentRequest: string;
  paymentConfirmed: string;
  paymentRejected: string;
  paymentRefunded: string;
  unavailableItem: string;
  humanHandoff: string;
};

export type SalesCatalogAutomationSettings = {
  paymentStatusNotifications: boolean;
  useConversationWhatsappFirst: boolean;
  defaultWhatsappInstanceId: string | null;
  defaultAgentId: string | null;
};

export type SalesCatalogOrderBumpItem = {
  productId: string;
  active: boolean;
  badge: string | null;
  title: string | null;
  description: string | null;
  triggerText: string | null;
  triggerProductId?: string | null;
  triggerCategory?: string | null;
  minimumSubtotal?: number | null;
};

export type SalesCatalogOrderBumpSettings = {
  webSurfaces?: string[];
  enabled: boolean;
  whatsappEnabled: boolean;
  checkoutEnabled: boolean;
  autoSuggestionsEnabled: boolean;
  maxOffersPerOrder: number | null;
  items: SalesCatalogOrderBumpItem[];
};

export type SalesCatalogCommerceAgentSettings = {
  enabled: boolean;
  mode: SalesCatalogCommerceAgentMode;
  surfaces: SalesCatalogCommerceAgentSurface[];
  verticalPlaybook: SalesCatalogCommerceAgentVerticalPlaybook;
  maxOffersPerSession: number | null;
  allowAutoAddToCart: boolean;
  checkoutQuietMode: boolean;
  agentDockLabel: string | null;
};

export type SalesCatalogProductInventory = {
  status: SalesCatalogStockStatus;
  quantity: number | null;
  lowStockThreshold: number | null;
  allowBackorder: boolean;
  notes: string | null;
};

export type SalesCatalogProductOffer = {
  salePrice: string | null;
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  couponCode: string | null;
  couponDescription: string | null;
  callToAction: string | null;
  notes: string | null;
};

export type SalesCatalogProductFulfillment = {
  agendaResourceId?: string | null;
  mode: SalesCatalogFulfillmentMode;
  schedulingRequired: boolean;
  serviceDuration: string | null;
  deliveryInstructions: string | null;
  accessInstructions: string | null;
};

export type SalesCatalogMedia = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  storageUrl: string;
  objectKey?: string | null;
  kind: SalesCatalogMediaKind;
  createdAt: string | null;
};

export type SalesCatalogProductDimensions = {
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
};

export type SalesCatalogProductShipping = {
  weightGrams: number | null;
  dimensions: SalesCatalogProductDimensions;
  profile: SalesCatalogShippingProfile;
  notes: string | null;
};

export type SalesCatalogProductQuickDetail = {
  id: string;
  label: string;
  value: string;
};

export type SalesCatalogProductPageContent = {
  fullDescription: string | null;
  usage: string | null;
  shippingInfo: string | null;
  faq: string | null;
  importantNotice: string | null;
  quickDetails: SalesCatalogProductQuickDetail[];
};

export type SalesCatalogSku = {
  id: string | null;
  companyId: string;
  catalogItemId: string | null;
  skuCode: string;
  title: string | null;
  attributes: SalesCatalogItemAttribute[];
  price: string | null;
  salePrice: string | null;
  currency: string;
  stockStatus: SalesCatalogStockStatus;
  stockQuantity: number | null;
  lowStockThreshold: number | null;
  weightGrams: number | null;
  dimensions: SalesCatalogProductDimensions;
  mediaIds: string[];
  status: SalesCatalogSkuStatus;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SalesCatalogShippingWeightTier = {
  id: string;
  name: string;
  active: boolean;
  maxWeightGrams: number | null;
  price: string | null;
  minDays: number | null;
  maxDays: number | null;
};

export type SalesCatalogShippingService = {
  id: string;
  provider: SalesCatalogShippingProvider;
  name: string;
  active: boolean;
  tiers: SalesCatalogShippingWeightTier[];
};

export type SalesCatalogWhatsappExportTarget = {
  whatsappInstanceId: string;
  agentId: string | null;
  status: SalesCatalogWhatsappExportStatus;
  exportedAt: string | null;
  providerProductId: string | null;
};

export type ClientSalesCatalogWhatsappInstance = {
  id: string;
  companyId: string;
  agentId: string | null;
  agentName: string | null;
  displayName: string | null;
  phoneNumber: string | null;
  status: string;
  tokenReady: boolean;
  label: string;
};

export type ClientSalesCatalogItem = {
  foodComposition?: FoodCompositionPolicy;
  id: string;
  companyId: string;
  title: string;
  description: string;
  category: string | null;
  price: string | null;
  currency: string;
  status: SalesCatalogItemStatus;
  tag: string;
  highlightLabel: string | null;
  storeFeatured: boolean;
  storeFeaturedRank: number | null;
  storeFeaturedAt: string | null;
  media: SalesCatalogMedia[];
  attributes: SalesCatalogItemAttribute[];
  inventory: SalesCatalogProductInventory;
  skus: SalesCatalogSku[];
  offer: SalesCatalogProductOffer;
  fulfillment: SalesCatalogProductFulfillment;
  shipping: SalesCatalogProductShipping;
  billingCycle: SalesCatalogBillingCycle;
  billingInterval: SalesCatalogBillingInterval;
  pageContent: SalesCatalogProductPageContent;
  productOriginType: SalesCatalogProductOriginType;
  commercialFlowType: SalesCatalogCommercialFlowType;
  revenueOwnerType: SalesCatalogRevenueOwnerType;
  commissionPolicyType: SalesCatalogCommissionPolicyType;
  commissionEligible: boolean;
  platformProductId: string | null;
  platformProductCode: string | null;
  platformProductCommissionPercentage: number | null;
  platformProductCommissionReleaseDays: number | null;
  platformProductAgentPrompt: string | null;
  actionVersion?: number;
  activityProfile?: { templateId: string; professionalIdentity?: { name: string; registration: string; state: string; showPublic: boolean } };
  salesDestination: SalesCatalogSalesDestination;
  /** Days until the customer is called again after buying; null uses the activity default, 0 turns it off. */
  returnAfterDays?: number | null;
  returnRepeat?: boolean;
  productUrl: string | null;
  externalLinkButtonId: string | null;
  externalLinkButtonLabel: string | null;
  externalLinkButtonTag: string | null;
  externalLinkButtonTrackingUrl: string | null;
  assignedAgentIds: string[];
  assignedWhatsappInstanceIds: string[];
  sourceAgentId: string | null;
  sourceWhatsappInstanceId: string | null;
  whatsappExportTargets: SalesCatalogWhatsappExportTarget[];
  source: SalesCatalogSource;
  whatsappCatalogId: string | null;
  whatsappCatalogJid: string | null;
  whatsappCatalogHidden: boolean;
  whatsappCatalogStatus: string | null;
  /** WhatsApp review of the exported product (APPROVED, REJECTED, PENDING...). */
  whatsappCatalogReview?: string | null;
  /** Set when a platform rule (Revisão de produtos) hides this product or blocks its sale. */
  complianceBlock?: { action: "block_all" | "block_checkout"; message: string } | null;
  whatsappCatalogSyncedAt: string | null;
  readiness: "ready" | "needs_media" | "needs_description";
  createdAt: string | null;
  updatedAt: string | null;
};

export function isSalesCatalogCheckoutTrackingProduct(
  item: Pick<ClientSalesCatalogItem, "title" | "category" | "description" | "salesDestination" | "productUrl" | "externalLinkButtonId" | "source">,
) {
  const title = normalizeCatalogVisibilityText(item.title);
  const category = normalizeCatalogVisibilityText(item.category);
  const description = normalizeCatalogVisibilityText(item.description);
  const source = normalizeCatalogVisibilityText(item.source);
  const isLegacyImportedLink = Boolean(item.externalLinkButtonId)
    || category === "links importados"
    || description.includes("produto importado dos botoes antigos");

  return isLegacyImportedLink && (
    title.startsWith("pagamento pedido")
    || source === "sales_catalog_checkout"
    || item.salesDestination === "connectyhub_checkout"
    || isSalesCatalogCheckoutUrl(item.productUrl)
  );
}

export function isSalesCatalogDisplayableProduct(item: ClientSalesCatalogItem) {
  return item.status !== "archived" && !isSalesCatalogCheckoutTrackingProduct(item);
}

export type ClientSalesCatalogOrderItem = {
  foodSummary?: string | null;
  id: string;
  orderId: string;
  companyId: string;
  catalogItemId: string | null;
  skuId: string | null;
  skuCode: string | null;
  title: string;
  tag: string | null;
  quantity: number;
  unitPrice: string | null;
  salePrice: string | null;
  total: string | null;
  attributes: SalesCatalogItemAttribute[];
  fulfillment: SalesCatalogProductFulfillment;
  productOriginType: SalesCatalogProductOriginType;
  commercialFlowType: SalesCatalogCommercialFlowType;
  revenueOwnerType: SalesCatalogRevenueOwnerType;
  commissionEligible: boolean;
  platformProductId: string | null;
  platformProductCode: string | null;
  platformProductCommissionPercentage: number | null;
  platformProductCommissionReleaseDays: number | null;
  createdAt: string | null;
};

function normalizeCatalogVisibilityText(value: unknown) {
  return typeof value === "string"
    ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
    : "";
}

function isSalesCatalogCheckoutUrl(value: string | null) {
  if (!value) return false;

  try {
    const url = new URL(value);
    const path = url.pathname.toLowerCase();
    return path === "/checkout" || path.startsWith("/checkout/");
  } catch {
    return false;
  }
}

export type ClientSalesCatalogOrder = {
  id: string;
  companyId: string;
  leadId: string | null;
  conversationId: string | null;
  source: string;
  status: SalesCatalogOrderStatus;
  paymentStatus: SalesCatalogPaymentStatus;
  fulfillmentStatus: SalesCatalogFulfillmentStatus;
  customerName: string | null;
  customerPhone: string | null;
  customerDocument: string | null;
  customerEmail: string | null;
  destinationCep: string | null;
  destinationAddress: string | null;
  subtotal: string | null;
  discountTotal: string | null;
  shippingTotal: string | null;
  total: string | null;
  paymentMethod: string | null;
  shippingMethod: string | null;
  agentNotes: string | null;
  internalNotes: string | null;
  latestPaymentSessionId: string | null;
  commercialFlowType: SalesCatalogCommercialFlowType;
  revenueOwnerType: SalesCatalogRevenueOwnerType;
  containsPlatformProducts: boolean;
  commissionEligible: boolean;
  inventoryDeductedAt: string | null;
  inventoryRestoredAt: string | null;
  paymentWhatsappNotifiedAt: string | null;
  inventoryDeductedItems: number;
  inventoryRestoredItems: number;
  items: ClientSalesCatalogOrderItem[];
  createdBy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ClientSalesCatalogPaymentIntegration = {
  id: string;
  companyId: string;
  provider: SalesCatalogPaymentProvider;
  mode: SalesCatalogPaymentIntegrationMode;
  status: SalesCatalogPaymentIntegrationStatus;
  accountLabel: string | null;
  providerAccountId: string | null;
  publicKey: string | null;
  tokenExpiresAt: string | null;
  connectedAt: string | null;
  lastError: string | null;
  webhookUrl: string | null;
  hasAccessToken: boolean;
  hasRefreshToken: boolean;
  hasWebhookSecret: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ClientSalesCatalogPaymentSession = {
  id: string;
  companyId: string;
  orderId: string;
  integrationId: string | null;
  provider: SalesCatalogPaymentProvider;
  method: SalesCatalogPaymentSessionMethod;
  status: SalesCatalogPaymentSessionStatus;
  amount: string;
  currency: string;
  payerEmail: string | null;
  providerPaymentId: string | null;
  providerStatus: string | null;
  providerStatusDetail: string | null;
  checkoutUrl: string | null;
  pixQrCode: string | null;
  pixQrCodeBase64: string | null;
  pixTicketUrl: string | null;
  externalReference: string;
  expiresAt: string | null;
  paidAt: string | null;
  failureReason: string | null;
  paymentOwnerType: SalesCatalogRevenueOwnerType;
  commercialFlowType: SalesCatalogCommercialFlowType;
  revenueOwnerType: SalesCatalogRevenueOwnerType;
  commissionEligible: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SalesCatalogCheckoutStage = "paid" | "pending" | "abandoned" | "failed" | "cancelled" | "refunded";

export type SalesCatalogCheckoutStatusSummary = {
  stage: SalesCatalogCheckoutStage;
  label: string;
  description: string;
  isAbandoned: boolean;
  isTerminal: boolean;
};

export const defaultSalesCatalogAbandonedCheckoutMinutes = 30;

export function resolveSalesCatalogCheckoutStatus(input: {
  order: Pick<ClientSalesCatalogOrder, "status" | "paymentStatus" | "createdAt" | "updatedAt">;
  paymentSession?: Pick<ClientSalesCatalogPaymentSession, "status" | "createdAt" | "updatedAt" | "paidAt" | "expiresAt" | "failureReason"> | null;
  abandonedAfterMinutes?: number | null;
  now?: Date | string | number;
}): SalesCatalogCheckoutStatusSummary {
  const order = input.order;
  const session = input.paymentSession ?? null;

  if (order.paymentStatus === "confirmed" || order.status === "paid" || session?.status === "approved") {
    return {
      stage: "paid",
      label: "Pago",
      description: "Pagamento confirmado. O pedido ja pode seguir para preparo, entrega ou execucao.",
      isAbandoned: false,
      isTerminal: true,
    };
  }

  if (order.paymentStatus === "refunded" || session?.status === "refunded") {
    return {
      stage: "refunded",
      label: "Reembolsado",
      description: "Pagamento reembolsado. Confira estoque, repasse e continuidade do atendimento.",
      isAbandoned: false,
      isTerminal: true,
    };
  }

  if (order.paymentStatus === "failed" || session?.status === "rejected" || session?.status === "error") {
    return {
      stage: "failed",
      label: "Falhou",
      description: "Pagamento recusado ou com erro. Reenvie checkout ou assuma o atendimento.",
      isAbandoned: false,
      isTerminal: false,
    };
  }

  if (order.status === "cancelled" || session?.status === "cancelled" || session?.status === "expired") {
    return {
      stage: "cancelled",
      label: session?.status === "expired" ? "Expirado" : "Cancelado",
      description: "Pedido cancelado ou checkout expirado. O lead pode precisar de recuperacao manual.",
      isAbandoned: false,
      isTerminal: true,
    };
  }

  const abandonedAfterMinutes = input.abandonedAfterMinutes ?? defaultSalesCatalogAbandonedCheckoutMinutes;
  const lastActivity = getCheckoutLastActivityMs(order, session);
  const nowMs = normalizeCheckoutNowMs(input.now);
  const canBeAbandoned = order.status === "pending_payment"
    || order.paymentStatus === "pending"
    || session?.status === "created"
    || session?.status === "pending";

  if (canBeAbandoned && lastActivity > 0 && nowMs - lastActivity >= abandonedAfterMinutes * 60_000) {
    return {
      stage: "abandoned",
      label: "Abandonado",
      description: "O lead chegou ao checkout, mas nao concluiu dentro do tempo definido.",
      isAbandoned: true,
      isTerminal: false,
    };
  }

  return {
    stage: "pending",
    label: "Aguardando",
    description: session ? "Checkout gerado e aguardando pagamento." : "Pedido criado, mas ainda sem checkout gerado.",
    isAbandoned: false,
    isTerminal: false,
  };
}

function getCheckoutLastActivityMs(
  order: Pick<ClientSalesCatalogOrder, "createdAt" | "updatedAt">,
  session: Pick<ClientSalesCatalogPaymentSession, "createdAt" | "updatedAt" | "paidAt" | "expiresAt"> | null,
) {
  return Math.max(
    normalizeCheckoutDateMs(session?.paidAt),
    normalizeCheckoutDateMs(session?.updatedAt),
    normalizeCheckoutDateMs(session?.createdAt),
    normalizeCheckoutDateMs(order.updatedAt),
    normalizeCheckoutDateMs(order.createdAt),
  );
}

function normalizeCheckoutNowMs(value: Date | string | number | undefined) {
  if (value instanceof Date) {
    return value.getTime();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  return normalizeCheckoutDateMs(value) || Date.now();
}

function normalizeCheckoutDateMs(value: string | number | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (!value) return 0;

  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

export type SalesCatalogShippingRule = {
  uf: string;
  state: string;
  active: boolean;
  cepStart: string | null;
  cepEnd: string | null;
  price: string | null;
  minDays: number | null;
  maxDays: number | null;
  freeShippingThreshold: string | null;
  services: SalesCatalogShippingService[];
  notes: string | null;
};

export type SalesCatalogGeoPoint = {
  lat: number;
  lng: number;
};

export type SalesCatalogLocalDeliveryZoneShape = "radius" | "neighborhoods" | "polygon" | "cep";
export type SalesCatalogLocalDeliveryAuthority = "auto" | "coordinates" | "cep" | "address";

export type SalesCatalogLocalDeliveryZone = {
  id: string;
  name: string;
  active: boolean;
  shape: SalesCatalogLocalDeliveryZoneShape;
  priority?: number;
  cepStart?: string | null;
  cepEnd?: string | null;
  baseAddress: string | null;
  baseLatitude: number | null;
  baseLongitude: number | null;
  radiusKm: number | null;
  polygon: SalesCatalogGeoPoint[];
  neighborhoods: string[];
  cities: string[];
  price: string | null;
  minDays: number | null;
  maxDays: number | null;
  freeDeliveryThreshold: string | null;
  orderMinimum: string | null;
  notes: string | null;
};

export type ClientSalesCatalogShippingSettings = {
  id: string;
  companyId: string;
  configured: boolean;
  shippingEnabled: boolean;
  localDeliveryEnabled: boolean;
  localPickup: boolean;
  originCep: string | null;
  defaultHandlingDays: number | null;
  rules: SalesCatalogShippingRule[];
  localDeliveryZones: SalesCatalogLocalDeliveryZone[];
  localDeliveryAuthority?: SalesCatalogLocalDeliveryAuthority;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SalesCatalogShippingDestination = {
  cep: string;
  uf: string;
  state: string;
};

export type SalesCatalogShippingQuote = {
  serviceId: string;
  serviceName: string;
  provider: SalesCatalogShippingProvider | "manual";
  price: string;
  minDays: number | null;
  maxDays: number | null;
  uf: string;
  state: string;
  cep: string;
  weightGrams: number;
  weightSource: "product" | "default";
  notes: string | null;
};

export type ClientSalesCatalogSettings = {
  id: string;
  companyId: string;
  configured: boolean;
  businessType: SalesCatalogBusinessType;
  categories: string[];
  attributes: SalesCatalogAttribute[];
  storefront: SalesCatalogStorefrontSettings;
  trackInventory: boolean;
  variationMedia: boolean;
  paymentMethods: SalesCatalogPaymentMethod[];
  pagBank: SalesCatalogPagBankSettings;
  asaas: SalesCatalogAsaasSettings;
  orderPolicy: SalesCatalogOrderPolicy;
  leadDataPolicy: SalesCatalogLeadDataPolicy;
  messageTemplates: SalesCatalogWhatsAppMessageTemplates;
  automationSettings: SalesCatalogAutomationSettings;
  orderBumps: SalesCatalogOrderBumpSettings;
  commerceAgent: SalesCatalogCommerceAgentSettings;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SalesCatalogStorefrontSettings = {
  publicDisplayName: string | null;
  heroTitle: string | null;
  heroHighlight: string | null;
  heroSubtitle: string | null;
  headerText: string | null;
  footerText: string | null;
  footerContactText: string | null;
  primaryColor: string | null;
  textColor: string | null;
  buttonColor: string | null;
  buttonTextColor: string | null;
  cardTextColor: string | null;
  offerTextColor: string | null;
  heroTitleColor: string | null;
  heroHighlightColor: string | null;
  categoryStripColor: string | null;
  categoryIconColor: string | null;
  bodyFont: SalesCatalogStorefrontFontPreset | null;
  headingFont: SalesCatalogStorefrontFontPreset | null;
  homeCategoryNames: string[];
  categoryIcons: Record<string, SalesCatalogCategoryIconId>;
};

export type SalesCatalogCommerceSettings = Pick<
  ClientSalesCatalogSettings,
  "paymentMethods" | "pagBank" | "asaas" | "orderPolicy" | "leadDataPolicy" | "messageTemplates" | "automationSettings" | "orderBumps" | "commerceAgent"
>;

export const salesCatalogCommerceAgentModeOptions: Array<{
  value: SalesCatalogCommerceAgentMode;
  label: string;
}> = [
  { value: "observer", label: "Observador" },
  { value: "assistant", label: "Assistente" },
  { value: "active_seller", label: "Vendedor ativo" },
];

export const salesCatalogCommerceAgentSurfaceOptions: Array<{
  value: SalesCatalogCommerceAgentSurface;
  label: string;
}> = [
  { value: "store", label: "Loja" },
  { value: "product", label: "Produto" },
  { value: "cart", label: "Carrinho" },
  { value: "checkout", label: "Checkout" },
];

export const salesCatalogCommerceAgentVerticalPlaybookOptions: Array<{
  value: SalesCatalogCommerceAgentVerticalPlaybook;
  label: string;
}> = [
  { value: "generic", label: "Generico" },
  { value: "food", label: "Alimentacao" },
  { value: "fashion", label: "Moda" },
  { value: "beauty", label: "Beleza" },
  { value: "real_estate", label: "Imoveis" },
  { value: "services", label: "Servicos" },
  { value: "digital", label: "Digital" },
  { value: "physical", label: "Produtos fisicos" },
];

export const salesCatalogPaymentMethodTemplates: SalesCatalogPaymentMethod[] = [
  {
    id: "pix",
    label: "Pix",
    enabled: true,
    instructions: "Gerar Pix automatico no gateway conectado, enviar copia-e-cola no WhatsApp e acompanhar confirmacao por webhook.",
    requiresProof: false,
  },
  {
    id: "card_link",
    label: "Cartao por link",
    enabled: false,
    instructions: "Enviar checkout seguro ConnectyHub depois de confirmar produto, frete e dados do lead.",
    requiresProof: false,
  },
  {
    id: "boleto",
    label: "Boleto",
    enabled: false,
    instructions: "Disponibilizar boleto somente no checkout ConnectyHub depois de confirmar dados do lead.",
    requiresProof: false,
  },
  {
    id: "cash_on_delivery",
    label: "Pagamento na entrega",
    enabled: false,
    instructions: "Confirmar endereco, disponibilidade e taxa antes de concluir o pedido.",
    requiresProof: false,
  },
  {
    id: "manual",
    label: "Combinar com atendente",
    enabled: true,
    instructions: "Acionar humano quando o lead pedir condicao especial, desconto ou contrato.",
    requiresProof: false,
  },
];

export function isDefaultSalesCatalogPaymentMethodEnabled(id: SalesCatalogPaymentMethodId) {
  return id === "pix" || id === "card_link";
}

export function createDefaultSalesCatalogPaymentMethods(): SalesCatalogPaymentMethod[] {
  return salesCatalogPaymentMethodTemplates.map((method) => ({
    ...method,
    enabled: isDefaultSalesCatalogPaymentMethodEnabled(method.id),
    instructions: method.instructions,
    requiresProof: false,
  }));
}

export const salesCatalogPagBankPaymentMethodOptions: Array<{
  id: SalesCatalogPagBankPaymentMethod;
  label: string;
}> = [
  { id: "pix", label: "Pix" },
  { id: "credit_card", label: "Cartao de credito" },
  { id: "debit_card", label: "Cartao de debito" },
  { id: "boleto", label: "Boleto" },
];

export const salesCatalogAsaasPaymentMethodOptions: Array<{
  id: SalesCatalogAsaasPaymentMethod;
  label: string;
}> = [
  { id: "pix", label: "Pix" },
  { id: "credit_card", label: "Cartao de credito" },
  { id: "boleto", label: "Boleto" },
];

export function createDefaultSalesCatalogPagBankSettings(): SalesCatalogPagBankSettings {
  return {
    enabledMethods: ["pix"],
    maxInstallments: 1,
    interestFreeInstallments: 1,
    softDescriptor: null,
    pixExpirationMinutes: 1440,
    checkoutExpirationMinutes: 60,
    allowBuyerEdit: true,
    recurringEnabled: false,
  };
}

export function createDefaultSalesCatalogAsaasSettings(): SalesCatalogAsaasSettings {
  return {
    enabledMethods: ["pix", "credit_card"],
    maxInstallments: 1,
    interestFreeInstallments: 1,
    softDescriptor: null,
    pixExpirationDays: 1,
    checkoutExpirationMinutes: 60,
    boletoDueDays: 3,
    boletoAutoCancelDays: 1,
    allowBuyerEdit: true,
    recurringEnabled: false,
  };
}

export const salesCatalogLeadDataFields: Array<{ value: SalesCatalogLeadDataField; label: string }> = [
  { value: "name", label: "Nome" },
  { value: "phone", label: "Telefone" },
  { value: "cep", label: "CEP" },
  { value: "address", label: "Endereco" },
  { value: "cpf_cnpj", label: "CPF/CNPJ" },
  { value: "email", label: "E-mail" },
];

export function createDefaultSalesCatalogOrderPolicy(): SalesCatalogOrderPolicy {
  return {
    minimumOrderValue: null,
    reservationPolicy: "manual_approval",
    allowOrderWithoutPayment: false,
    requireHumanConfirmation: false,
    askCepBeforeQuote: false,
    abandonedCartMinutes: null,
    followUpDays: null,
  };
}

export function createDefaultSalesCatalogLeadDataPolicy(): SalesCatalogLeadDataPolicy {
  return {
    requiredFields: [],
    consentMessage: null,
    retentionDays: null,
  };
}

export function createDefaultSalesCatalogMessageTemplates(): SalesCatalogWhatsAppMessageTemplates {
  return {
    orderSummary: "{cliente}, segue o resumo do pedido {pedido}: {itens}. Total: {valor}.",
    paymentRequest: "{cliente}, para concluir o pedido {pedido}, use o link de pagamento abaixo. Assim que pagar, eu te aviso por aqui.",
    paymentConfirmed: "{cliente}, pagamento confirmado para o pedido {pedido}. Vamos seguir com a separacao e te manter informado por aqui.",
    paymentRejected: "{cliente}, o pagamento do pedido {pedido} nao foi aprovado. Nenhuma cobranca foi concluida. Tente outro cartao ou use Pix.",
    paymentRefunded: "{cliente}, o pagamento do pedido {pedido} foi estornado. Se precisar de ajuda para refazer a compra, eu te acompanho por aqui.",
    unavailableItem: "{cliente}, esse item ficou indisponivel agora. Posso te mostrar uma alternativa parecida ou chamar uma pessoa do time.",
    humanHandoff: "{cliente}, vou chamar uma pessoa do nosso time para continuar seu atendimento por aqui.",
  };
}

export function createDefaultSalesCatalogAutomationSettings(): SalesCatalogAutomationSettings {
  return {
    paymentStatusNotifications: true,
    useConversationWhatsappFirst: true,
    defaultWhatsappInstanceId: null,
    defaultAgentId: null,
  };
}

export function createDefaultSalesCatalogOrderBumps(): SalesCatalogOrderBumpSettings {
  return {
    enabled: true,
    whatsappEnabled: true,
    checkoutEnabled: true,
    autoSuggestionsEnabled: true,
    maxOffersPerOrder: 1,
    items: [],
  };
}

export function createDefaultSalesCatalogCommerceAgentSettings(): SalesCatalogCommerceAgentSettings {
  return {
    enabled: true,
    mode: "assistant",
    surfaces: ["store", "product", "cart", "checkout"],
    verticalPlaybook: "generic",
    maxOffersPerSession: 2,
    allowAutoAddToCart: false,
    checkoutQuietMode: true,
    agentDockLabel: "Estou por aqui",
  };
}

export function createDefaultSalesCatalogCommerceSettings(): SalesCatalogCommerceSettings {
  return {
    paymentMethods: createDefaultSalesCatalogPaymentMethods(),
    pagBank: createDefaultSalesCatalogPagBankSettings(),
    asaas: createDefaultSalesCatalogAsaasSettings(),
    orderPolicy: createDefaultSalesCatalogOrderPolicy(),
    leadDataPolicy: createDefaultSalesCatalogLeadDataPolicy(),
    messageTemplates: createDefaultSalesCatalogMessageTemplates(),
    automationSettings: createDefaultSalesCatalogAutomationSettings(),
    orderBumps: createDefaultSalesCatalogOrderBumps(),
    commerceAgent: createDefaultSalesCatalogCommerceAgentSettings(),
  };
}

export type SalesCatalogContentInput = {
  title: string;
  description: string;
  category?: string | null;
  price?: string | null;
  currency?: string | null;
  media?: SalesCatalogMedia[];
  attributes?: SalesCatalogItemAttribute[];
  inventory?: SalesCatalogProductInventory | null;
  offer?: SalesCatalogProductOffer | null;
  fulfillment?: SalesCatalogProductFulfillment | null;
  shipping?: SalesCatalogProductShipping | null;
  pageContent?: SalesCatalogProductPageContent | null;
  billingCycle?: SalesCatalogBillingCycle | null;
  billingInterval?: SalesCatalogBillingInterval | null;
  salesDestination?: SalesCatalogSalesDestination | null;
  productUrl?: string | null;
  externalLinkButtonTag?: string | null;
};

export const brazilianStates: Array<{ uf: string; state: string }> = [
  { uf: "AC", state: "Acre" },
  { uf: "AL", state: "Alagoas" },
  { uf: "AP", state: "Amapa" },
  { uf: "AM", state: "Amazonas" },
  { uf: "BA", state: "Bahia" },
  { uf: "CE", state: "Ceara" },
  { uf: "DF", state: "Distrito Federal" },
  { uf: "ES", state: "Espirito Santo" },
  { uf: "GO", state: "Goias" },
  { uf: "MA", state: "Maranhao" },
  { uf: "MT", state: "Mato Grosso" },
  { uf: "MS", state: "Mato Grosso do Sul" },
  { uf: "MG", state: "Minas Gerais" },
  { uf: "PA", state: "Para" },
  { uf: "PB", state: "Paraiba" },
  { uf: "PR", state: "Parana" },
  { uf: "PE", state: "Pernambuco" },
  { uf: "PI", state: "Piaui" },
  { uf: "RJ", state: "Rio de Janeiro" },
  { uf: "RN", state: "Rio Grande do Norte" },
  { uf: "RS", state: "Rio Grande do Sul" },
  { uf: "RO", state: "Rondonia" },
  { uf: "RR", state: "Roraima" },
  { uf: "SC", state: "Santa Catarina" },
  { uf: "SP", state: "Sao Paulo" },
  { uf: "SE", state: "Sergipe" },
  { uf: "TO", state: "Tocantins" },
];

export const salesCatalogShippingServiceTemplates: SalesCatalogShippingService[] = [
  {
    id: "correios_pac",
    provider: "correios",
    name: "Correios PAC",
    active: false,
    tiers: [
      { id: "pac_300g", name: "Ate 300 g", active: true, maxWeightGrams: 300, price: null, minDays: null, maxDays: null },
      { id: "pac_1kg", name: "Ate 1 kg", active: true, maxWeightGrams: 1000, price: null, minDays: null, maxDays: null },
      { id: "pac_5kg", name: "Ate 5 kg", active: true, maxWeightGrams: 5000, price: null, minDays: null, maxDays: null },
    ],
  },
  {
    id: "correios_sedex",
    provider: "correios",
    name: "Correios Sedex",
    active: false,
    tiers: [
      { id: "sedex_300g", name: "Ate 300 g", active: true, maxWeightGrams: 300, price: null, minDays: null, maxDays: null },
      { id: "sedex_1kg", name: "Ate 1 kg", active: true, maxWeightGrams: 1000, price: null, minDays: null, maxDays: null },
      { id: "sedex_5kg", name: "Ate 5 kg", active: true, maxWeightGrams: 5000, price: null, minDays: null, maxDays: null },
    ],
  },
  {
    id: "transportadora",
    provider: "carrier",
    name: "Transportadora",
    active: false,
    tiers: [
      { id: "carrier_1kg", name: "Ate 1 kg", active: true, maxWeightGrams: 1000, price: null, minDays: null, maxDays: null },
      { id: "carrier_5kg", name: "Ate 5 kg", active: true, maxWeightGrams: 5000, price: null, minDays: null, maxDays: null },
      { id: "carrier_10kg", name: "Ate 10 kg", active: true, maxWeightGrams: 10000, price: null, minDays: null, maxDays: null },
    ],
  },
];

export const defaultSalesCatalogShippingRules: SalesCatalogShippingRule[] = brazilianStates.map((state) => ({
  ...state,
  active: false,
  cepStart: null,
  cepEnd: null,
  price: null,
  minDays: null,
  maxDays: null,
  freeShippingThreshold: null,
  services: createDefaultSalesCatalogShippingServices(),
  notes: null,
}));

export const salesCatalogBusinessTemplates: Array<{
  value: SalesCatalogBusinessType;
  label: string;
  categories: string[];
  attributes: SalesCatalogAttribute[];
  trackInventory: boolean;
  variationMedia: boolean;
}> = [
  {
    value: "fashion",
    label: "Moda / roupas",
    categories: ["Camisetas", "Moletons", "Calcas", "Vestidos", "Calcados", "Acessorios"],
    attributes: [
      { id: "size", name: "Tamanho", values: ["PP", "P", "M", "G", "GG", "XG"], required: true },
      { id: "color", name: "Cor", values: ["Preto", "Branco", "Azul", "Vermelho", "Verde"], required: true },
      { id: "gender", name: "Publico", values: ["Masculino", "Feminino", "Unissex", "Infantil"], required: false },
      { id: "material", name: "Material", values: ["Algodao", "Poliester", "Jeans", "Moletom"], required: false },
    ],
    trackInventory: true,
    variationMedia: true,
  },
  {
    value: "physical",
    label: "Produtos fisicos",
    categories: ["Produtos", "Kits", "Acessorios", "Reposicao", "Lancamentos"],
    attributes: [
      { id: "brand", name: "Marca", values: ["Marca propria"], required: false },
      { id: "model", name: "Modelo", values: ["Padrao"], required: false },
      { id: "condition", name: "Condicao", values: ["Novo", "Seminovo", "Usado"], required: false },
      { id: "capacity", name: "Capacidade", values: ["Pequeno", "Medio", "Grande"], required: false },
    ],
    trackInventory: true,
    variationMedia: true,
  },
  {
    value: "services",
    label: "Servicos",
    categories: ["Consulta", "Plano mensal", "Projeto", "Suporte", "Instalacao"],
    attributes: [
      { id: "duration", name: "Duracao", values: ["30 min", "1 hora", "Mensal", "Projeto fechado"], required: false },
      { id: "format", name: "Formato", values: ["Online", "Presencial", "Hibrido"], required: false },
      { id: "urgency", name: "Prazo", values: ["Padrao", "Prioritario", "Emergencial"], required: false },
    ],
    trackInventory: false,
    variationMedia: false,
  },
  {
    value: "digital",
    label: "Curso / infoproduto",
    categories: ["Curso", "Mentoria", "Comunidade", "E-book", "Template"],
    attributes: [
      { id: "access", name: "Acesso", values: ["Vitalicio", "12 meses", "Mensal"], required: false },
      { id: "level", name: "Nivel", values: ["Iniciante", "Intermediario", "Avancado"], required: false },
      { id: "format", name: "Formato", values: ["Gravado", "Ao vivo", "Material digital"], required: false },
    ],
    trackInventory: false,
    variationMedia: false,
  },
  {
    value: "food",
    label: "Cardapio / alimentos",
    categories: ["Pratos", "Bebidas", "Sobremesas", "Combos", "Adicionais"],
    attributes: [
      { id: "size", name: "Tamanho", values: ["Pequeno", "Medio", "Grande", "Familia"], required: false },
      { id: "flavor", name: "Sabor", values: ["Tradicional", "Especial", "Picante"], required: false },
      { id: "temperature", name: "Temperatura", values: ["Quente", "Gelado"], required: false },
    ],
    trackInventory: false,
    variationMedia: true,
  },
  {
    value: "simple",
    label: "Catalogo simples",
    categories: ["Produtos", "Servicos", "Ofertas", "Kits"],
    attributes: [
      { id: "type", name: "Tipo", values: ["Produto", "Servico", "Kit"], required: false },
      { id: "availability", name: "Disponibilidade", values: ["Disponivel", "Sob encomenda", "Esgotado"], required: false },
    ],
    trackInventory: false,
    variationMedia: false,
  },
];

export function createSalesCatalogSlug(label: string) {
  const slug = label
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 44);

  return slug || "produto";
}

export function createSalesCatalogTag(label: string, id: string) {
  return `{{produto_${createSalesCatalogSlug(label)}_${id.slice(0, 6)}}}`;
}

export function resolveSalesCatalogMediaKind(contentType: string, fileName = ""): SalesCatalogMediaKind {
  const lowerType = contentType.toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (lowerType.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(lowerName)) {
    return "image";
  }

  if (lowerType.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(lowerName)) {
    return "video";
  }

  return "document";
}

export function emptySalesCatalogProductShipping(): SalesCatalogProductShipping {
  return {
    weightGrams: null,
    dimensions: {
      lengthCm: null,
      widthCm: null,
      heightCm: null,
    },
    profile: "default",
    notes: null,
  };
}

export function emptySalesCatalogProductPageContent(): SalesCatalogProductPageContent {
  return {
    fullDescription: null,
    usage: null,
    shippingInfo: null,
    faq: null,
    importantNotice: null,
    quickDetails: [],
  };
}

export function createDefaultSalesCatalogSku(input: {
  companyId?: string;
  catalogItemId?: string | null;
  skuCode?: string | null;
  title?: string | null;
  price?: string | null;
  salePrice?: string | null;
  currency?: string | null;
  stockStatus?: SalesCatalogStockStatus;
  stockQuantity?: number | null;
  weightGrams?: number | null;
  dimensions?: SalesCatalogProductDimensions;
} = {}): SalesCatalogSku {
  return {
    id: null,
    companyId: input.companyId ?? "",
    catalogItemId: input.catalogItemId ?? null,
    skuCode: input.skuCode?.trim() || "SKU",
    title: input.title ?? null,
    attributes: [],
    price: input.price ?? null,
    salePrice: input.salePrice ?? null,
    currency: input.currency ?? "BRL",
    stockStatus: input.stockStatus ?? "in_stock",
    stockQuantity: input.stockQuantity ?? null,
    lowStockThreshold: null,
    weightGrams: input.weightGrams ?? null,
    dimensions: input.dimensions ?? { lengthCm: null, widthCm: null, heightCm: null },
    mediaIds: [],
    status: "active",
    createdAt: null,
    updatedAt: null,
  };
}

export function emptySalesCatalogProductInventory(): SalesCatalogProductInventory {
  return {
    status: "in_stock",
    quantity: null,
    lowStockThreshold: null,
    allowBackorder: false,
    notes: null,
  };
}

export function emptySalesCatalogProductOffer(): SalesCatalogProductOffer {
  return {
    salePrice: null,
    saleStartsAt: null,
    saleEndsAt: null,
    couponCode: null,
    couponDescription: null,
    callToAction: null,
    notes: null,
  };
}

export function emptySalesCatalogProductFulfillment(): SalesCatalogProductFulfillment {
  return {
    mode: "physical",
    schedulingRequired: false,
    serviceDuration: null,
    deliveryInstructions: null,
    accessInstructions: null,
  };
}

export function createDefaultSalesCatalogShippingServices(): SalesCatalogShippingService[] {
  return salesCatalogShippingServiceTemplates.map((service) => ({
    ...service,
    tiers: service.tiers.map((tier) => ({ ...tier })),
  }));
}

export function formatSalesCatalogWeight(weightGrams: number) {
  if (weightGrams >= 1000) {
    return `${(weightGrams / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg`;
  }

  return `${weightGrams.toLocaleString("pt-BR")} g`;
}

export function formatSalesCatalogShippingProfile(profile: SalesCatalogShippingProfile) {
  if (profile === "free") return "frete gratis";
  if (profile === "custom") return "frete combinado no atendimento";
  return "usar tabela de frete por estado";
}

export function formatSalesCatalogSalesDestination(destination: SalesCatalogSalesDestination) {
  if (destination === "external_site") return "site externo";
  if (destination === "appointment") return "agendamento";
  if (destination === "manual_handoff") return "revisar destino da venda";
  return "checkout ConnectyHub";
}

export function formatSalesCatalogBillingInterval(interval: SalesCatalogBillingInterval) {
  if (interval === "week") return "semanal";
  if (interval === "quarter") return "trimestral";
  if (interval === "year") return "anual";
  return "mensal";
}

export function formatSalesCatalogBillingCycleWithInterval(
  cycle: SalesCatalogBillingCycle,
  interval: SalesCatalogBillingInterval,
) {
  if (cycle === "recurring") return `recorrente ${formatSalesCatalogBillingInterval(interval)}`;
  return "pagamento unico";
}

export function buildSalesCatalogContent(input: SalesCatalogContentInput) {
  const lines = [
    `Produto/oferta: ${input.title}`,
    input.category ? `Categoria: ${input.category}` : "",
    input.price ? `Preco: ${input.price}${input.currency ? ` ${input.currency}` : ""}` : "",
    input.billingCycle
      ? `Cobranca: ${formatSalesCatalogBillingCycleWithInterval(input.billingCycle, input.billingInterval ?? "month")}`
      : "",
    input.salesDestination ? `Destino da venda: ${formatSalesCatalogSalesDestination(input.salesDestination)}` : "",
    input.productUrl ? `Link externo: ${input.productUrl}` : "",
    input.externalLinkButtonTag ? `Botao externo do agente: ${input.externalLinkButtonTag}` : "",
    input.description ? `Descricao: ${input.description}` : "",
  ];
  const attributes = input.attributes ?? [];
  const media = input.media ?? [];
  const inventory = input.inventory ?? emptySalesCatalogProductInventory();
  const offer = input.offer ?? emptySalesCatalogProductOffer();
  const fulfillment = input.fulfillment ?? emptySalesCatalogProductFulfillment();
  const shipping = input.shipping ?? emptySalesCatalogProductShipping();
  const pageContent = input.pageContent ?? emptySalesCatalogProductPageContent();
  const inventoryLines = buildInventoryLines(inventory);
  const offerLines = buildOfferLines(offer);
  const fulfillmentLines = buildFulfillmentLines(fulfillment);
  const shippingLines = buildShippingLines(shipping);
  const pageContentLines = buildProductPageContentLines(pageContent);

  if (attributes.length > 0) {
    lines.push("Variacoes disponiveis:");
    for (const item of attributes) {
      if (item.values.length > 0) {
        lines.push(`- ${item.name}: ${item.values.join(", ")}`);
      }
    }
  }

  if (media.length > 0) {
    lines.push("Arquivos disponiveis:");
    for (const item of media) {
      lines.push(`- ${item.kind}: ${item.fileName} (${item.storageUrl})`);
    }
  }

  if (inventoryLines.length > 0) {
    lines.push("Estoque e disponibilidade:");
    lines.push(...inventoryLines);
  }

  if (offerLines.length > 0) {
    lines.push("Oferta comercial:");
    lines.push(...offerLines);
  }

  if (fulfillmentLines.length > 0) {
    lines.push("Entrega/execucao:");
    lines.push(...fulfillmentLines);
  }

  if (shippingLines.length > 0) {
    lines.push("Entrega e frete:");
    lines.push(...shippingLines);
  }

  if (pageContentLines.length > 0) {
    lines.push("Conteudo da pagina do produto:");
    lines.push(...pageContentLines);
  }

  return lines.filter(Boolean).join("\n");
}

export function getSalesCatalogReadiness(input: { description: string; media: SalesCatalogMedia[] }) {
  if (!input.description.trim()) return "needs_description" as const;
  if (input.media.length === 0) return "needs_media" as const;
  return "ready" as const;
}

export function formatSalesCatalogInline(item: ClientSalesCatalogItem) {
  const lines = [
    item.title,
    item.price ? `Valor: ${item.price}${item.currency ? ` ${item.currency}` : ""}` : "",
    `Cobranca: ${formatSalesCatalogBillingCycleWithInterval(item.billingCycle, item.billingInterval)}`,
    `Destino da venda: ${formatSalesCatalogSalesDestination(item.salesDestination)}`,
    item.salesDestination === "external_site" && item.externalLinkButtonTag
      ? `Botao para enviar ao lead: ${item.externalLinkButtonTag}`
      : "",
    item.salesDestination === "external_site" && item.productUrl
      ? `Site do produto: ${item.productUrl}`
      : "",
    item.description,
  ];
  const attributes = item.attributes.filter((attribute) => attribute.values.length > 0);
  const media = item.media.slice(0, 4);
  const inventoryLines = buildInventoryLines(item.inventory);
  const offerLines = buildOfferLines(item.offer);
  const fulfillmentLines = buildFulfillmentLines(item.fulfillment);
  const shippingLines = buildShippingLines(item.shipping);
  const pageContentLines = buildProductPageContentLines(item.pageContent);

  if (attributes.length > 0) {
    lines.push("Variacoes disponiveis:");
    for (const attribute of attributes) {
      lines.push(`- ${attribute.name}: ${attribute.values.join(", ")}`);
    }
  }

  if (media.length > 0) {
    lines.push("Arquivos que vou te mandar aqui no WhatsApp:");
    for (const file of media) {
      lines.push(`- ${file.fileName}`);
    }
  }

  if (inventoryLines.length > 0) {
    lines.push("Estoque e disponibilidade:");
    lines.push(...inventoryLines);
  }

  if (offerLines.length > 0) {
    lines.push("Oferta comercial:");
    lines.push(...offerLines);
  }

  if (fulfillmentLines.length > 0) {
    lines.push("Entrega/execucao:");
    lines.push(...fulfillmentLines);
  }

  if (shippingLines.length > 0) {
    lines.push("Entrega e frete:");
    lines.push(...shippingLines);
  }

  if (pageContentLines.length > 0) {
    lines.push("Conteudo da pagina do produto:");
    lines.push(...pageContentLines);
  }

  return lines.filter(Boolean).join("\n");
}

function buildInventoryLines(inventory: SalesCatalogProductInventory) {
  const lines: string[] = [`- Status: ${formatSalesCatalogStockStatus(inventory.status)}`];

  if (inventory.quantity !== null) {
    lines.push(`- Quantidade disponivel: ${inventory.quantity}`);
  }

  if (inventory.lowStockThreshold !== null) {
    lines.push(`- Alerta de baixo estoque: ${inventory.lowStockThreshold}`);
  }

  if (inventory.allowBackorder) {
    lines.push("- Aceita encomenda quando acabar.");
  }

  if (inventory.notes) {
    lines.push(`- Observacoes: ${inventory.notes}`);
  }

  return lines;
}

export function formatSalesCatalogStockStatus(status: SalesCatalogStockStatus) {
  if (status === "out_of_stock") return "esgotado";
  if (status === "on_backorder") return "sob encomenda";
  return "disponivel";
}

function buildOfferLines(offer: SalesCatalogProductOffer) {
  const lines: string[] = [];

  if (offer.salePrice) {
    lines.push(`- Preco promocional: ${offer.salePrice}`);
  }

  if (offer.saleStartsAt || offer.saleEndsAt) {
    lines.push(`- Validade: ${offer.saleStartsAt ?? "agora"} ate ${offer.saleEndsAt ?? "sem data final"}`);
  }

  if (offer.couponCode) {
    lines.push(`- Cupom: ${offer.couponCode}${offer.couponDescription ? ` (${offer.couponDescription})` : ""}`);
  }

  if (offer.callToAction) {
    lines.push(`- Chamada de venda: ${offer.callToAction}`);
  }

  if (offer.notes) {
    lines.push(`- Condicoes: ${offer.notes}`);
  }

  return lines;
}

function buildFulfillmentLines(fulfillment: SalesCatalogProductFulfillment) {
  const lines: string[] = [`- Tipo: ${formatSalesCatalogFulfillmentMode(fulfillment.mode)}`];

  if (fulfillment.schedulingRequired) {
    lines.push("- Precisa agendamento.");
  }

  if (fulfillment.serviceDuration) {
    lines.push(`- Duracao/prazo: ${fulfillment.serviceDuration}`);
  }

  if (fulfillment.deliveryInstructions) {
    lines.push(`- Entrega: ${fulfillment.deliveryInstructions}`);
  }

  if (fulfillment.accessInstructions) {
    lines.push(`- Acesso/execucao: ${fulfillment.accessInstructions}`);
  }

  return lines;
}

export function formatSalesCatalogFulfillmentMode(mode: SalesCatalogFulfillmentMode) {
  if (mode === "digital") return "digital no WhatsApp";
  if (mode === "service") return "servico/agendamento";
  if (mode === "subscription") return "assinatura/plano";
  return "produto fisico";
}

export function formatSalesCatalogOrderStatus(status: SalesCatalogOrderStatus) {
  if (status === "pending_payment") return "aguardando pagamento";
  if (status === "paid") return "pago";
  if (status === "in_preparation") return "em separacao";
  if (status === "shipped") return "enviado";
  if (status === "delivered") return "entregue";
  if (status === "cancelled") return "cancelado";
  if (status === "needs_human") return "precisa humano";
  return "rascunho";
}

export function formatSalesCatalogPaymentStatus(status: SalesCatalogPaymentStatus) {
  if (status === "proof_sent") return "comprovante enviado";
  if (status === "confirmed") return "confirmado";
  if (status === "failed") return "falhou";
  if (status === "refunded") return "estornado";
  return "pendente";
}

export function formatSalesCatalogPaymentSessionStatus(status: SalesCatalogPaymentSessionStatus) {
  if (status === "approved") return "pago";
  if (status === "rejected") return "recusado";
  if (status === "cancelled") return "cancelado";
  if (status === "expired") return "expirado";
  if (status === "refunded") return "estornado";
  if (status === "error") return "erro";
  if (status === "pending") return "aguardando pagamento";
  return "criado";
}

export function formatSalesCatalogPaymentIntegrationStatus(status: SalesCatalogPaymentIntegrationStatus) {
  if (status === "connected") return "conectado";
  if (status === "disabled") return "desativado";
  if (status === "error") return "erro";
  return "pendente";
}

export function formatSalesCatalogFulfillmentStatus(status: SalesCatalogFulfillmentStatus) {
  if (status === "scheduled") return "agendado";
  if (status === "in_progress") return "em andamento";
  if (status === "fulfilled") return "concluido";
  if (status === "cancelled") return "cancelado";
  return "pendente";
}

function buildShippingLines(shipping: SalesCatalogProductShipping) {
  const lines: string[] = [];
  const dimensions = [
    shipping.dimensions.lengthCm ? `${shipping.dimensions.lengthCm}cm C` : "",
    shipping.dimensions.widthCm ? `${shipping.dimensions.widthCm}cm L` : "",
    shipping.dimensions.heightCm ? `${shipping.dimensions.heightCm}cm A` : "",
  ].filter(Boolean);

  if (shipping.weightGrams) {
    lines.push(`- Peso: ${formatSalesCatalogWeight(shipping.weightGrams)}`);
  }

  if (dimensions.length > 0) {
    lines.push(`- Dimensoes: ${dimensions.join(" x ")}`);
  }

  if (shipping.profile !== "default") {
    lines.push(`- Perfil: ${formatSalesCatalogShippingProfile(shipping.profile)}`);
  }

  if (shipping.notes) {
    lines.push(`- Observacoes: ${shipping.notes}`);
  }

  return lines;
}

function buildProductPageContentLines(pageContent: SalesCatalogProductPageContent) {
  const lines: string[] = [];

  if (pageContent.fullDescription) {
    lines.push(`- Descricao completa: ${pageContent.fullDescription}`);
  }

  if (pageContent.usage) {
    lines.push(`- Modo de uso: ${pageContent.usage}`);
  }

  if (pageContent.shippingInfo) {
    lines.push(`- Informacoes de envio: ${pageContent.shippingInfo}`);
  }

  if (pageContent.faq) {
    lines.push(`- Perguntas frequentes: ${pageContent.faq}`);
  }

  if (pageContent.importantNotice) {
    lines.push(`- Aviso importante: ${pageContent.importantNotice}`);
  }

  for (const detail of pageContent.quickDetails) {
    lines.push(`- Detalhe rapido: ${detail.label}: ${detail.value}`);
  }

  return lines;
}

/** Import provenance belongs to the dashboard, never to customer-facing copy. */
export function customerCatalogHighlight(label: string | null | undefined) {
  return label && !/^importad[oa]\s+(?:do whatsapp|por ia)$/i.test(label.trim()) ? label : null;
}
