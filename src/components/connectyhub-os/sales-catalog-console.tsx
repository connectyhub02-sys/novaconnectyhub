"use client";
import { FoodCompositionEditor } from "./food-composition-editor";
import { defaultFoodComposition } from "@/lib/sales-catalog/food-composition";
import { OperationHoursEditor } from "./operation-hours-editor";
import { AgendaResourceSelect } from "./agenda-resource-select";
import { AgendaActivationNotice, useAgendaActivation } from "./use-agenda-activation";
import { DialogFrame } from "@/components/ui/dialog-frame";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDown,
  ArrowUp,
  BadgePercent,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  CloudDownload,
  Copy,
  CreditCard,
  CalendarDays,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Navigation,
  PackagePlus,
  PencilLine,
  Plus,
  RefreshCw,
  QrCode,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Tags,
  Trash2,
  Truck,
  Upload,
  Video,
  X,
} from "lucide-react";
import { HelpHint } from "./guided-help";
import { NeonBadge, PageHeader, Panel } from "./panel-primitives";
import { PanelTabs, readPanelTabParam, writePanelTabParams } from "./panel-tabs";
import type { ClientCompany } from "@/lib/client-os/companies";
import {
  brazilianStates,
  createDefaultSalesCatalogCommerceSettings,
  defaultSalesCatalogShippingRules,
  defaultSalesCatalogAbandonedCheckoutMinutes,
  formatSalesCatalogFulfillmentStatus,
  formatSalesCatalogFulfillmentMode,
  formatSalesCatalogOrderStatus,
  formatSalesCatalogPaymentStatus,
  formatSalesCatalogPaymentSessionStatus,
  formatSalesCatalogSalesDestination,
  formatSalesCatalogStockStatus,
  formatSalesCatalogWeight,
  resolveSalesCatalogCheckoutStatus,
  salesCatalogLeadDataFields,
  salesCatalogBusinessTemplates,
  type ClientSalesCatalogItem,
  type ClientSalesCatalogOrder,
  type ClientSalesCatalogPaymentIntegration,
  type ClientSalesCatalogPaymentSession,
  type ClientSalesCatalogSettings,
  type ClientSalesCatalogShippingSettings,
  type ClientSalesCatalogWhatsappInstance,
  type SalesCatalogAttribute,
  type SalesCatalogBillingCycle,
  type SalesCatalogBillingInterval,
  type SalesCatalogBusinessType,
  type SalesCatalogCheckoutStage,
  type SalesCatalogCommercialFlowType,
  type SalesCatalogCommerceAgentSettings,
  type SalesCatalogFulfillmentStatus,
  type SalesCatalogItemAttribute,
  type SalesCatalogItemStatus,
  type SalesCatalogLeadDataField,
  type SalesCatalogMedia,
  type SalesCatalogFulfillmentMode,
  type SalesCatalogOrderStatus,
  type SalesCatalogOrderPolicy,
  type SalesCatalogPaymentMethod,
  type SalesCatalogAsaasSettings,
  type SalesCatalogPagBankSettings,
  type SalesCatalogPaymentStatus,
  type SalesCatalogPaymentSessionStatus,
  type SalesCatalogRevenueOwnerType,
  type SalesCatalogReservationPolicy,
  type SalesCatalogSalesDestination,
  type SalesCatalogOrderBumpSettings,
  type SalesCatalogSku,
  type SalesCatalogSkuStatus,
  type SalesCatalogGeoPoint,
  type SalesCatalogLocalDeliveryZone,
  type SalesCatalogLocalDeliveryZoneShape,
  type SalesCatalogShippingQuote,
  type SalesCatalogShippingProfile,
  type SalesCatalogShippingRule,
  type SalesCatalogShippingService,
  type SalesCatalogShippingWeightTier,
  type SalesCatalogStockStatus,
  type SalesCatalogStorefrontSettings,
  type SalesCatalogWhatsAppMessageTemplates,
} from "@/lib/sales-catalog/shared";
import { SalesCatalogCategoryIconGlyph } from "@/components/sales-catalog/category-icon-glyph";
import {
  resolveSalesCatalogCategoryIconId,
  salesCatalogCategoryIconOptions,
  type SalesCatalogCategoryIconId,
} from "@/lib/sales-catalog/category-icons";
import {
  formatOrganizationLocationServiceMode,
  normalizeOrganizationLocations,
  type OrganizationLocation,
  type OrganizationLocationServiceMode,
} from "@/lib/company-locations/shared";
import type {
  ClientSalesCatalogImportEvent,
  ClientSalesCatalogImportJob,
  ClientSalesCatalogImportItem,
  SalesCatalogImportDuplicateAction,
  SalesCatalogImportDestination,
  SalesCatalogImportItemPatch,
  SalesCatalogImportPlatform,
  SalesCatalogImportSourceKind,
  SalesCatalogImportTargetMode,
} from "@/lib/sales-catalog/importer";
import { HighlightLabelInput } from "./highlight-label-input";
import { CatalogImportGallery } from "./catalog-import-gallery";
import { cn } from "@/lib/utils";

type Notice = {
  tone: "success" | "warning" | "error";
  message: string;
};

const salesCatalogBrowserEventsChannel = "connectyhub:sales-catalog-events";
const salesCatalogAiImportPanelEnabled = false;

function publishSalesCatalogUpdated(input: { companyId: string; itemIds?: string[] }) {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
    return;
  }

  const channel = new BroadcastChannel(salesCatalogBrowserEventsChannel);
  channel.postMessage({
    companyId: input.companyId,
    itemIds: input.itemIds ?? [],
    type: "sales-catalog-updated",
  });
  channel.close();
}

function publishSalesCatalogItemDeleted(input: { companyId: string; itemId: string }) {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) {
    return;
  }

  const channel = new BroadcastChannel(salesCatalogBrowserEventsChannel);
  channel.postMessage({
    companyId: input.companyId,
    itemId: input.itemId,
    type: "sales-catalog-item-deleted",
  });
  channel.close();
}

type SalesCatalogConsoleProps = {
  initialCompanies: ClientCompany[];
  initialCompanyLocations: Record<string, OrganizationLocation[]>;
  initialItems: ClientSalesCatalogItem[];
  initialOrders: ClientSalesCatalogOrder[];
  initialPaymentIntegrations: ClientSalesCatalogPaymentIntegration[];
  initialPaymentSessions: ClientSalesCatalogPaymentSession[];
  initialSettings: ClientSalesCatalogSettings[];
  initialShippingSettings: ClientSalesCatalogShippingSettings[];
  initialWhatsappInstances: ClientSalesCatalogWhatsappInstance[];
  initialCompanyId: string | null;
};

type CatalogTab = "setup" | "shipping" | "products" | "checkout" | "orders" | "payments" | "whatsapp";
type CatalogSetupSub = "geral" | "categorias" | "variacoes" | "horario" | "regras";
type CatalogShippingSub = "entrega" | "faixas" | "cep";
type CatalogProductsSub = "itens" | "novo" | "whatsapp" | "importar" | "carrinho";
type CatalogOrdersSub = "pedidos" | "novo";
/** Nome de cada aba no endereço (?aba=). */
const catalogTabSlugs: Record<CatalogTab, string> = { setup: "configuracao", shipping: "entrega", products: "produtos", checkout: "checkouts", orders: "pedidos", payments: "pagamentos", whatsapp: "whatsapp" };
const catalogSubValues: Record<string, readonly string[]> = {
  setup: ["geral", "categorias", "variacoes", "horario", "regras"],
  shipping: ["entrega", "faixas", "cep"],
  products: ["itens", "novo", "whatsapp", "importar", "carrinho"],
  orders: ["pedidos", "novo"],
};
type SalesCatalogProductFormTab = "essential" | "pricing" | "page" | "media" | "stock" | "delivery";
type CommercialFlowFilter = "all" | SalesCatalogCommercialFlowType;
type CheckoutStageFilter = "all" | SalesCatalogCheckoutStage;
type ProductPageQuickDetailDraft = {
  id: string;
  label: string;
  value: string;
};
type SalesCatalogCheckoutRecord = {
  abandonedMinutes: number;
  amount: number;
  customerLabel: string;
  customerPhone: string | null;
  latestAt: string | null;
  order: ClientSalesCatalogOrder;
  paymentSession: ClientSalesCatalogPaymentSession | null;
  status: ReturnType<typeof resolveSalesCatalogCheckoutStatus>;
};
type CatalogImportPatchMap = Record<string, SalesCatalogImportItemPatch>;
type CatalogImportMonitorStatus = ClientSalesCatalogImportJob["status"] | "preparing" | "uploading";
type CatalogImportPreviewItemStatus = "queued" | "scanning" | "ready" | "warning" | "failed";
type CatalogImportPreviewItem = {
  id: string;
  title: string;
  detail: string;
  price: string | null;
  imageUrl: string | null;
  status: CatalogImportPreviewItemStatus;
};
type CatalogImportMonitorState = {
  open: boolean;
  jobId: string | null;
  title: string;
  sourcePlatform: SalesCatalogImportPlatform;
  sourceKind: SalesCatalogImportSourceKind;
  status: CatalogImportMonitorStatus;
  message: string;
  previewItems: CatalogImportPreviewItem[];
  visiblePreviewCount: number;
  errorMessage: string | null;
  startedAt: number;
};

type CatalogImportPlatformOption = {
  value: SalesCatalogImportPlatform;
  label: string;
  description: string;
  sourceKind: SalesCatalogImportSourceKind;
  acceptedSourceKinds: SalesCatalogImportSourceKind[];
  accept: string;
  fileTypeLabel: string;
  fileExample: string;
  defaultTitle?: string;
};

const catalogImportPlatformOptions: CatalogImportPlatformOption[] = [
  {
    value: "auto",
    label: "Detectar automaticamente",
    description: "Use quando não souber a origem. A ConnectyHub tenta ler pelo tipo do arquivo e pelos campos encontrados.",
    sourceKind: "mixed",
    acceptedSourceKinds: ["text", "csv", "excel", "pdf", "image"],
    accept: ".txt,.md,.csv,.tsv,.json,.pdf,.xls,.xlsx,.png,.jpg,.jpeg,.webp,image/*,application/pdf,text/plain,text/csv,application/json",
    fileTypeLabel: "Detectar pelo arquivo",
    fileExample: "Exemplo: CSV, Excel, PDF, foto do cardápio ou TXT com lista de produtos.",
  },
  {
    value: "anota_ai",
    label: "Anota Ai",
    description: "Prioridade para cardapios de delivery. Aceita exportação, planilha, PDF ou foto do cardápio.",
    sourceKind: "mixed",
    acceptedSourceKinds: ["csv", "excel", "pdf", "image"],
    accept: ".csv,.tsv,.xls,.xlsx,.pdf,.png,.jpg,.jpeg,.webp,image/*,application/pdf,text/csv,text/tab-separated-values",
    fileTypeLabel: "Exportação, planilha, PDF ou foto",
    fileExample: "Exemplo: exportação do cardápio do Anota Ai, planilha de produtos, PDF do menu ou foto legivel do cardápio.",
    defaultTitle: "Cardápio Anota Ai",
  },
  {
    value: "woocommerce",
    label: "WooCommerce",
    description: "CSV exportado do WooCommerce, incluindo preço regular, preço promocional, categorias, estoque e URLs de imagem.",
    sourceKind: "csv",
    acceptedSourceKinds: ["csv"],
    accept: ".csv,text/csv",
    fileTypeLabel: "CSV do WooCommerce",
    fileExample: "Exemplo: Produtos > Exportar > Gerar CSV, com colunas Nome, Preço, Categorias, Estoque, SKU e Imagens.",
    defaultTitle: "Catálogo WooCommerce",
  },
  {
    value: "shopify",
    label: "Shopify",
    description: "CSV de produtos e variantes do Shopify. Imagens dependem de URLs publicas no arquivo.",
    sourceKind: "csv",
    acceptedSourceKinds: ["csv"],
    accept: ".csv,text/csv",
    fileTypeLabel: "CSV do Shopify",
    fileExample: "Exemplo: exportação Products CSV do Shopify com Handle, Title, Variant Price, Image Src e variantes.",
    defaultTitle: "Catálogo Shopify",
  },
  {
    value: "wix",
    label: "Wix Stores",
    description: "Exportação do Wix Stores com produtos, preços e links. Fotos entram se houver URL acessivel.",
    sourceKind: "csv",
    acceptedSourceKinds: ["csv"],
    accept: ".csv,text/csv",
    fileTypeLabel: "CSV do Wix Stores",
    fileExample: "Exemplo: arquivo CSV exportado do Wix Stores com nome, descrição, preço, SKU e imagens publicas.",
    defaultTitle: "Catálogo Wix",
  },
  {
    value: "nuvemshop",
    label: "Nuvemshop",
    description: "Exportação de produtos da Nuvemshop. A IA revisa nomes, variações e preços antes de publicar.",
    sourceKind: "csv",
    acceptedSourceKinds: ["csv"],
    accept: ".csv,text/csv",
    fileTypeLabel: "CSV da Nuvemshop",
    fileExample: "Exemplo: exportação de produtos da Nuvemshop em CSV com nome, preço, estoque, variantes e imagens.",
    defaultTitle: "Catálogo Nuvemshop",
  },
  {
    value: "loja_integrada",
    label: "Loja Integrada",
    description: "CSV de produtos da Loja Integrada, com suporte a categorias, estoque e links externos.",
    sourceKind: "csv",
    acceptedSourceKinds: ["csv"],
    accept: ".csv,text/csv",
    fileTypeLabel: "CSV da Loja Integrada",
    fileExample: "Exemplo: exportação de produtos da Loja Integrada em CSV com nome, categoria, preço, estoque e URL.",
    defaultTitle: "Catálogo Loja Integrada",
  },
  {
    value: "tray",
    label: "Tray",
    description: "CSV Tray. Produtos podem ser vendidos dentro da ConnectyHub ou manter link externo.",
    sourceKind: "csv",
    acceptedSourceKinds: ["csv"],
    accept: ".csv,text/csv",
    fileTypeLabel: "CSV da Tray",
    fileExample: "Exemplo: exportação de produtos Tray em CSV com descrição, preço, estoque, variantes e imagens.",
    defaultTitle: "Catálogo Tray",
  },
  {
    value: "ifood",
    label: "iFood / cardápio delivery",
    description: "Use para cardápio de restaurante, pizzaria, hamburgueria e adicionais. Imagens podem precisar de upload manual.",
    sourceKind: "mixed",
    acceptedSourceKinds: ["csv", "excel", "pdf", "image"],
    accept: ".csv,.tsv,.xls,.xlsx,.pdf,.png,.jpg,.jpeg,.webp,image/*,application/pdf,text/csv,text/tab-separated-values",
    fileTypeLabel: "Cardápio, planilha, PDF ou foto",
    fileExample: "Exemplo: planilha de cardápio, PDF do menu ou foto legivel com categorias, tamanhos e adicionais.",
    defaultTitle: "Cardápio delivery",
  },
  {
    value: "generic_menu",
    label: "PDF ou foto de cardápio",
    description: "A IA le produtos, categorias, tamanhos e adicionais. Fotos reais dos produtos normalmente ficam para upload depois.",
    sourceKind: "mixed",
    acceptedSourceKinds: ["pdf", "image"],
    accept: ".pdf,.png,.jpg,.jpeg,.webp,image/*,application/pdf",
    fileTypeLabel: "PDF ou imagem",
    fileExample: "Exemplo: PDF do cardápio ou foto clara do menu impresso, de preferência uma página por imagem.",
    defaultTitle: "Cardápio por IA",
  },
  {
    value: "generic_sheet",
    label: "Planilha generica",
    description: "CSV, XLSX ou TSV com nomes e preços. Ideal para catalogos simples enviados por fornecedores.",
    sourceKind: "excel",
    acceptedSourceKinds: ["csv", "excel"],
    accept: ".csv,.tsv,.xls,.xlsx,text/csv,text/tab-separated-values,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    fileTypeLabel: "CSV ou Excel",
    fileExample: "Exemplo: planilha com colunas Produto, Descrição, Preço, Categoria, Estoque, SKU e URL da imagem.",
    defaultTitle: "Planilha de produtos",
  },
];
const defaultCatalogImportPlatformOption = catalogImportPlatformOptions[0]!;

type SettingsDraft = {
  businessType: SalesCatalogBusinessType;
  categoriesText: string;
  attributes: SalesCatalogAttribute[];
  storefront: SalesCatalogStorefrontSettings;
  trackInventory: boolean;
  variationMedia: boolean;
  paymentMethods: SalesCatalogPaymentMethod[];
  pagBank: SalesCatalogPagBankSettings;
  asaas: SalesCatalogAsaasSettings;
  orderPolicy: SalesCatalogOrderPolicy;
  leadDataPolicy: ClientSalesCatalogSettings["leadDataPolicy"];
  messageTemplates: SalesCatalogWhatsAppMessageTemplates;
  automationSettings: ClientSalesCatalogSettings["automationSettings"];
  orderBumps: SalesCatalogOrderBumpSettings;
  commerceAgent: SalesCatalogCommerceAgentSettings;
};

type ShippingDraft = {
  shippingEnabled: boolean;
  localDeliveryEnabled: boolean;
  localPickup: boolean;
  originCep: string;
  defaultHandlingDays: string;
  rules: SalesCatalogShippingRule[];
  localDeliveryZones: SalesCatalogLocalDeliveryZone[];
  localDeliveryAuthority: "auto" | "coordinates" | "cep" | "address";
};

type CompanyLocationDraft = {
  id: string | null;
  label: string;
  serviceMode: OrganizationLocationServiceMode;
  address: string;
  cep: string;
  city: string;
  region: string;
  mapsUrl: string;
  latitude: string;
  longitude: string;
  isPrimary: boolean;
  notes: string;
};

type GoogleMapsConfig = {
  browserApiKey: string;
  mapId: string | null;
  configured: boolean;
  serverConfigured: boolean;
  error?: string | null;
};

type GoogleMapsLatLng = {
  lat: () => number;
  lng: () => number;
};

type GoogleMapsPath = {
  getLength: () => number;
  getAt: (index: number) => GoogleMapsLatLng;
};

type GoogleMapsMap = {
  fitBounds: (bounds: unknown) => void;
  setCenter: (point: SalesCatalogGeoPoint) => void;
  setZoom: (zoom: number) => void;
};

type GoogleMapsCircle = {
  getCenter: () => GoogleMapsLatLng | null;
  getRadius: () => number;
  setMap: (map: GoogleMapsMap | null) => void;
};

type GoogleMapsPolygon = {
  getPath: () => GoogleMapsPath;
  setMap: (map: GoogleMapsMap | null) => void;
};

type GoogleMapsListener = {
  remove: () => void;
};

type GoogleMapsPlace = {
  formatted_address?: string;
  name?: string;
  geometry?: {
    location?: GoogleMapsLatLng | null;
  } | null;
};

type GoogleMapsAutocomplete = {
  addListener: (eventName: string, handler: () => void) => GoogleMapsListener;
  getPlace: () => GoogleMapsPlace;
};

type GoogleMapsApi = {
  maps: {
    Circle: new (options: Record<string, unknown>) => GoogleMapsCircle;
    LatLngBounds: new () => { extend: (point: SalesCatalogGeoPoint) => void };
    Map: new (element: HTMLElement, options: Record<string, unknown>) => GoogleMapsMap;
    Polygon: new (options: Record<string, unknown>) => GoogleMapsPolygon;
    places?: {
      Autocomplete: new (input: HTMLInputElement, options: Record<string, unknown>) => GoogleMapsAutocomplete;
    };
    event: {
      addListener: (
        target: GoogleMapsCircle | GoogleMapsMap | GoogleMapsPath,
        eventName: string,
        handler: (event: { latLng?: GoogleMapsLatLng }) => void,
      ) => GoogleMapsListener;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleMapsApi;
    __connectyhubGoogleMapsLoaded?: () => void;
  }
}

const googleMapsScriptPromises = new Map<string, Promise<GoogleMapsApi>>();
const defaultLocalDeliveryMapCenter = { lat: -23.55052, lng: -46.633308 };

type ShippingQuoteResult = {
  item?: {
    id: string;
    title: string;
    weightGrams: number;
    weightSource: "product" | "default";
  };
  destination: {
    cep: string;
    uf: string;
    state: string;
  } | null;
  quotes: SalesCatalogShippingQuote[];
  error: string | null;
};

type SkuDraft = {
  id: string | null;
  skuCode: string;
  title: string;
  attributesText: string;
  price: string;
  salePrice: string;
  stockStatus: SalesCatalogSku["stockStatus"];
  stockQuantity: string;
  lowStockThreshold: string;
  weightGrams: string;
  status: SalesCatalogSkuStatus;
};

type SalesCatalogTone = "green" | "cyan" | "amber" | "rose" | "violet" | "zinc";

const salesCatalogToneStyles: Record<SalesCatalogTone, { rgb: string; fill: string; text: string; label: string }> = {
  green: { rgb: "52,211,153", fill: "#34d399", text: "text-emerald-200", label: "text-emerald-300" },
  cyan: { rgb: "34,211,238", fill: "#22d3ee", text: "text-cyan-200", label: "text-cyan-300" },
  amber: { rgb: "251,191,36", fill: "#fbbf24", text: "text-amber-200", label: "text-amber-300" },
  rose: { rgb: "251,113,133", fill: "#fb7185", text: "text-rose-200", label: "text-rose-300" },
  violet: { rgb: "167,139,250", fill: "#a78bfa", text: "text-violet-200", label: "text-violet-300" },
  zinc: { rgb: "148,163,184", fill: "#94a3b8", text: "text-slate-200", label: "text-slate-300" },
};

type CommerceFlowSummary = {
  flow: SalesCatalogCommercialFlowType;
  orders: number;
  orderAmount: number;
  approvedPayments: number;
  approvedAmount: number;
  pendingPayments: number;
  pendingAmount: number;
  failedPayments: number;
  commissionOrders: number;
  commissionApprovedAmount: number;
  paymentOwnerType: SalesCatalogRevenueOwnerType;
};

type CommerceSummary = {
  orderCount: number;
  orderAmount: number;
  approvedPayments: number;
  approvedAmount: number;
  pendingPayments: number;
  pendingAmount: number;
  failedPayments: number;
  clientApprovedAmount: number;
  connectyHubApprovedAmount: number;
  splitApprovedAmount: number;
  externalApprovedAmount: number;
  commissionOrders: number;
  commissionApprovedAmount: number;
  flows: CommerceFlowSummary[];
};

const statusOptions: Array<{ value: SalesCatalogItemStatus; label: string }> = [
  { value: "active", label: "Ativo" },
  { value: "draft", label: "Rascunho" },
];

const salesCatalogProductFormTabs: Array<{ id: SalesCatalogProductFormTab; label: string; icon: LucideIcon }> = [
  { id: "essential", label: "Essencial", icon: PackagePlus },
  { id: "pricing", label: "Preço", icon: BadgePercent },
  { id: "page", label: "Página", icon: FileText },
  { id: "media", label: "Mídia", icon: Upload },
  { id: "stock", label: "Estoque", icon: Tags },
  { id: "delivery", label: "Entrega", icon: Truck },
];

const companyLocationModeOptions: Array<{
  value: OrganizationLocationServiceMode;
  label: string;
  description: string;
}> = [
  {
    value: "public_storefront",
    label: "Atende público",
    description: "Loja, clinica ou sede que pode receber clientes.",
  },
  {
    value: "private_headquarters",
    label: "Sede privada",
    description: "Existe endereço, mas não atende presencialmente.",
  },
  {
    value: "warehouse_dispatch",
    label: "Galpao/envio",
    description: "Base usada para separar, despachar ou operar entregas.",
  },
  {
    value: "no_fixed_location",
    label: "Sem sede fixa",
    description: "Operacao online, delivery, dropshipping ou atendimento remoto.",
  },
];

const highlightLabelSuggestions = [
  "Mais vendido",
  "Mais procurado",
  "Melhor escolha",
  "Oferta especial",
  "Alta conversao",
  "Recomendado",
];

const orderStatusOptions: SalesCatalogOrderStatus[] = [
  "draft",
  "pending_payment",
  "paid",
  "in_preparation",
  "shipped",
  "delivered",
  "cancelled",
  "needs_human",
];

const paymentStatusOptions: SalesCatalogPaymentStatus[] = [
  "pending",
  "proof_sent",
  "confirmed",
  "failed",
  "refunded",
];

const fulfillmentStatusOptions: SalesCatalogFulfillmentStatus[] = [
  "pending",
  "scheduled",
  "in_progress",
  "fulfilled",
  "cancelled",
];

const commercialFlowFilterOptions: Array<{ value: CommercialFlowFilter; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "client_direct", label: "Venda própria" },
  { value: "connectyhub_resale", label: "Revenda CH" },
  { value: "connectyhub_direct", label: "Venda direta CH" },
  { value: "external_marketplace", label: "Marketplace externo" },
];

const checkoutStageFilterOptions: Array<{ value: CheckoutStageFilter; label: string }> = [
  { value: "all", label: "Todos" },
  { value: "paid", label: "Pagos" },
  { value: "pending", label: "Aguardando" },
  { value: "abandoned", label: "Abandonados" },
  { value: "failed", label: "Falhas" },
  { value: "cancelled", label: "Cancelados" },
  { value: "refunded", label: "Reembolsos" },
];

const salesCatalogHelpText: Record<string, string> = {
  Empresa: "Escolha em qual empresa esta configuração, produto ou pedido sera aplicado.",
  "Tipo de venda": "Defina o modelo principal do catálogo. Ele serve como base, mas categorias e variações continuam livres para você criar.",
  Categorias: "Cadastre as familias de produtos que o agente usara para organizar e filtrar o catálogo.",
  "Variações": "Crie atributos como tamanho, cor, material, público ou qualquer escolha que o cliente precisa confirmar.",
  "Pagamentos no WhatsApp": "Ative somente os metodos que a empresa aceita e escreva como o agente deve orientar o pagamento.",
  "Horário de funcionamento": "Dias e horários em que a loja aceita pedidos. O agente conversa a qualquer hora, mas só fecha pedidos com a loja aberta.",
  "Regras do pedido": "Defina valor mínimo, reserva, dados obrigatorios do cliente e quando uma pessoa precisa confirmar o pedido.",
  "Pedido mínimo": "Informe um valor mínimo quando a empresa so aceitar pedidos acima de uma faixa.",
  Reserva: "Escolha em que momento o estoque fica reservado para evitar venda duplicada.",
  "Carrinho parado": "Tempo em minutos para o agente retomar um pedido iniciado e ainda não concluído.",
  "Pos-venda": "Quantidade de dias para o agente acompanhar o cliente depois da compra.",
  Retencao: "Prazo em dias para manter os dados do lead registrados no catálogo.",
  Consentimento: "Mensagem curta que autoriza o uso dos dados do lead para montar e acompanhar o pedido.",
  "Mensagens automaticas": "Edite os textos que o agente pode usar em cada etapa da venda pelo WhatsApp.",
  "Resumo do pedido": "Modelo enviado quando o agente resume itens, entrega e total do pedido.",
  "Pedido de pagamento": "Mensagem usada para orientar pagamento, comprovante ou link de checkout.",
  "Pagamento confirmado": "Texto enviado quando o pagamento já foi conferido.",
  "Item indisponível": "Resposta para quando um produto, SKU ou variação não puder ser vendido.",
  "Transferencia humana": "Mensagem usada quando o atendimento precisa sair do agente e ir para uma pessoa.",
  "CEP de origem": "Opcional neste frete manual. Use quando quiser registrar a base de envio da loja.",
  "Separação": "Prazo interno, em dias, antes do produto ficar pronto para envio ou retirada.",
  "Serviços e faixas": "Configure transportadoras, tipos de entrega, prazos e faixas por peso.",
  "Calculo por CEP": "Teste um CEP real para conferir se as regras de frete retornam valor e prazo corretos.",
  "Produto do pedido": "Selecione o item que sera registrado como pedido vindo do WhatsApp.",
  "SKU / variação": "Escolha a combinação vendável quando o produto tiver estoque ou preço por variação.",
  "Importar do WhatsApp": "Use apenas quando a empresa já tem produtos no catálogo nativo do WhatsApp e quer trazer esses itens para a ConnectyHub.",
  "Vincular a agente": "Use apenas quando quiser restringir ou associar produtos a uma instancia/agente especifico.",
  "Lead no WhatsApp": "Dados do lead usados para localizar a conversa e continuar o atendimento.",
  Pedido: "Dados principais do pedido registrado a partir do WhatsApp.",
  Total: "Valor total do pedido, incluindo produto, frete ou ajustes manuais.",
  Pagamento: "Metodo ou status de pagamento associado ao pedido.",
  "Entrega e pagamento": "Regras de entrega, frete e recebimento usadas para concluir a venda.",
  Nome: "Nome público do produto como o cliente vera no catálogo e no WhatsApp.",
  Categoria: "Escolha uma categoria criada na configuração ou digite uma nova quando ainda não existir.",
  Valor: "Preço principal usado pelo agente para apresentar e fechar a venda.",
  "Valor promocional": "Preço de oferta exibido quando houver promoção ativa.",
  "Descrição comercial": "Explique o que e, benefícios, condições, entrega, garantia e objeccoes comuns.",
  "Oferta e fechamento": "Configure preço promocional, cupom, validade e chamada de venda.",
  "Modelo de cobrança": "Escolha pagamento único para produtos avulsos ou recorrente para planos, clubes, assinaturas e serviços continuos.",
  Periodicidade: "Defina de quanto em quanto tempo o produto recorrente deve ser cobrado.",
  Promocional: "Preço de oferta que pode substituir o valor principal durante uma campanha.",
  Cupom: "Código curto que o agente pode informar ao cliente.",
  Inicio: "Data em que a oferta passa a valer.",
  Fim: "Data final da oferta ou cupom.",
  "Variações deste item": "Selecione as variações realmente disponíveis neste produto.",
  "Estoque deste item": "Controle disponibilidade, quantidade, alerta e regra de encomenda.",
  Disponibilidade: "Status de estoque apresentado ao agente durante a venda.",
  Quantidade: "Quantidade disponível para venda quando o estoque for controlado.",
  "Alerta baixo": "Quantidade mínima para sinalizar reposição.",
  "SKUs e variações vendaveis": "Cadastre combinações vendaveis com preço, estoque e peso próprios.",
  "Entrega deste item": "Defina se o item e físico, digital, serviço ou assinatura e como sera entregue.",
  Tipo: "Escolha a natureza do item para orientar entrega, frete e mensagens do agente.",
  "Duracao ou prazo": "Informe prazo de serviço, tempo de acesso ou duracao do atendimento.",
  "Peso g": "Peso em gramas usado para calculo de frete quando for produto físico.",
  Peso: "Peso usado para frete quando o produto for físico.",
  "Qtd.": "Quantidade de estoque do SKU ou variação.",
  Frete: "Escolha se usa tabela padrão, frete grátis ou combinação manual.",
  "Comprimento cm": "Dimensao usada para cotação de envio quando aplicavel.",
  "Largura cm": "Dimensao usada para cotação de envio quando aplicavel.",
  "Altura cm": "Dimensao usada para cotação de envio quando aplicavel.",
  Comprimento: "Comprimento do pacote usado para calcular frete.",
  Largura: "Largura do pacote usada para calcular frete.",
  Altura: "Altura do pacote usada para calcular frete.",
  "Fotos, GIFs, vídeos ou arquivos": "Envie mídias e materiais que o agente pode apresentar ao lead.",
  Execucao: "Instrucoes para entrega digital, acesso, agendamento ou execucao do serviço.",
  "Observacao de frete": "Detalhes que o agente deve considerar antes de prometer envio ou prazo.",
  Status: "Controle se o produto fica ativo, rascunho ou arquivado.",
};

export function SalesCatalogConsole({
  initialCompanies,
  initialCompanyLocations,
  initialItems,
  initialOrders,
  initialPaymentSessions,
  initialSettings,
  initialShippingSettings,
  initialWhatsappInstances,
  initialCompanyId,
}: SalesCatalogConsoleProps) {
  const initialSelectedCompanyId = initialCompanyId ?? initialCompanies[0]?.id ?? "";
  const initialSelectedSettings = initialSettings.find((settings) => settings.companyId === initialSelectedCompanyId) ?? null;
  const initialSelectedShippingSettings = initialShippingSettings.find((settings) => settings.companyId === initialSelectedCompanyId) ?? null;
  const initialSelectedCompanyLocations = initialCompanyLocations[initialSelectedCompanyId] ?? [];
  const [companies] = useState(initialCompanies);
  const [items, setItems] = useState(initialItems);
  const [orders, setOrders] = useState(initialOrders);
  const [paymentSessions, setPaymentSessions] = useState(initialPaymentSessions);
  const [settings, setSettings] = useState(initialSettings);
  const [shippingSettings, setShippingSettings] = useState(initialShippingSettings);
  const [companyLocationsByCompanyId, setCompanyLocationsByCompanyId] = useState(initialCompanyLocations);
  const [whatsappInstances] = useState(initialWhatsappInstances);
  const [selectedCompanyId, setSelectedCompanyId] = useState(initialSelectedCompanyId);
  const [activeTab, setActiveTab] = useState<CatalogTab>(initialSelectedSettings?.configured ? "products" : "setup");
  const [setupSub, setSetupSub] = useState<CatalogSetupSub>("geral");
  const [shippingSub, setShippingSub] = useState<CatalogShippingSub>("entrega");
  const [productsSub, setProductsSub] = useState<CatalogProductsSub>("itens");
  const [ordersSub, setOrdersSub] = useState<CatalogOrdersSub>("pedidos");
  const [productFormTab, setProductFormTab] = useState<SalesCatalogProductFormTab>("essential");
  const [orderFlowFilter, setOrderFlowFilter] = useState<CommercialFlowFilter>("all");
  const [paymentFlowFilter, setPaymentFlowFilter] = useState<CommercialFlowFilter>("all");
  const [checkoutStageFilter, setCheckoutStageFilter] = useState<CheckoutStageFilter>("all");
  const [settingsDraft, setSettingsDraft] = useState<SettingsDraft>(() => buildSettingsDraft(initialSelectedSettings));
  const [categoryIconPicker, setCategoryIconPicker] = useState<string | null>(null);
  const [shippingDraft, setShippingDraft] = useState<ShippingDraft>(() => buildShippingDraft(initialSelectedShippingSettings));
  const [companyLocationDrafts, setCompanyLocationDrafts] = useState<CompanyLocationDraft[]>(() => toCompanyLocationDrafts(initialSelectedCompanyLocations));
  const [selectedShippingUf, setSelectedShippingUf] = useState(() => initialSelectedShippingSettings?.rules.find((rule) => rule.active)?.uf ?? "SP");
  const [selectedLocalDeliveryZoneId, setSelectedLocalDeliveryZoneId] = useState(() => resolveInitialLocalDeliveryZoneId(initialSelectedShippingSettings));
  const [googleMapsConfig, setGoogleMapsConfig] = useState<GoogleMapsConfig | null>(null);
  const [loadingGoogleMapsConfig, setLoadingGoogleMapsConfig] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingShipping, setSavingShipping] = useState(false);
  const [quoteItemId, setQuoteItemId] = useState("");
  const [quoteCep, setQuoteCep] = useState("");
  const [quoteResult, setQuoteResult] = useState<ShippingQuoteResult | null>(null);
  const [calculatingQuote, setCalculatingQuote] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [highlightLabel, setHighlightLabel] = useState("");
  const [storeFeatured, setStoreFeatured] = useState(false);
  const [storeFeaturedRank, setStoreFeaturedRank] = useState("");
  const [price, setPrice] = useState("");
  const [salesDestination, setSalesDestination] = useState<SalesCatalogSalesDestination>("connectyhub_checkout");
  const [productUrl, setProductUrl] = useState("");
  const [returnAfterDays, setReturnAfterDays] = useState("");
  const [returnRepeat, setReturnRepeat] = useState(false);
  const [externalButtonLabel, setExternalButtonLabel] = useState("");
  const [description, setDescription] = useState("");
  const [pageFullDescription, setPageFullDescription] = useState("");
  const [pageUsage, setPageUsage] = useState("");
  const [pageShippingInfo, setPageShippingInfo] = useState("");
  const [pageFaq, setPageFaq] = useState("");
  const [pageImportantNotice, setPageImportantNotice] = useState("");
  const [pageQuickDetails, setPageQuickDetails] = useState<ProductPageQuickDetailDraft[]>([]);
  const [salePrice, setSalePrice] = useState("");
  const [billingCycle, setBillingCycle] = useState<SalesCatalogBillingCycle>("one_time");
  const [billingInterval, setBillingInterval] = useState<SalesCatalogBillingInterval>("month");
  const [saleStartsAt, setSaleStartsAt] = useState("");
  const [saleEndsAt, setSaleEndsAt] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponDescription, setCouponDescription] = useState("");
  const [callToAction, setCallToAction] = useState("");
  const [offerNotes, setOfferNotes] = useState("");
  const [status, setStatus] = useState<SalesCatalogItemStatus>("active");
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string[]>>({});
  const [inventoryStatus, setInventoryStatus] = useState<SalesCatalogStockStatus>("in_stock");
  const [stockQuantity, setStockQuantity] = useState("");
  const [lowStockThreshold, setLowStockThreshold] = useState("");
  const [allowBackorder, setAllowBackorder] = useState(false);
  const [inventoryNotes, setInventoryNotes] = useState("");
  const [skuDrafts, setSkuDrafts] = useState<SkuDraft[]>([]);
  const [foodComposition, setFoodComposition] = useState(defaultFoodComposition());
  const [fulfillmentMode, setFulfillmentMode] = useState<SalesCatalogFulfillmentMode>("physical");
  const [suggestedDestination, setSuggestedDestination] = useState<SalesCatalogSalesDestination>("connectyhub_checkout");
  const [applyingDestination, setApplyingDestination] = useState(false);
  const [catalogActivity, setCatalogActivity] = useState<{ label: string | null; delivery: "brasil" | "regiao" | "nenhum" | "livre" }>({ label: null, delivery: "livre" });
  const agendaActivation = useAgendaActivation(selectedCompanyId);
  const actionEdited = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dashboard/sales-catalog/activity?companyId=${encodeURIComponent(selectedCompanyId)}`, { signal: controller.signal })
      .then(async response => { if (!response.ok) return null; return response.json(); })
      .then(data => { if (!controller.signal.aborted && data?.destination) { setCatalogActivity({ label: data.activityLabel ?? null, delivery: data.delivery ?? "livre" }); setSuggestedDestination(data.destination); if (!actionEdited.current) setSalesDestination(data.destination); } })
      .catch(() => {});
    return () => controller.abort();
  }, [selectedCompanyId]);
  const [agendaResourceId, setAgendaResourceId] = useState("");
  const [schedulingRequired, setSchedulingRequired] = useState(false);
  const [serviceDuration, setServiceDuration] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [accessInstructions, setAccessInstructions] = useState("");
  const [weightGrams, setWeightGrams] = useState("");
  const [lengthCm, setLengthCm] = useState("");
  const [widthCm, setWidthCm] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [shippingProfile, setShippingProfile] = useState<SalesCatalogShippingProfile>("default");
  const [shippingNotes, setShippingNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [editingMedia, setEditingMedia] = useState<SalesCatalogMedia[]>([]);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [selectedCatalogImportInstanceId, setSelectedCatalogImportInstanceId] = useState("");
  const [selectedCatalogExportInstanceId, setSelectedCatalogExportInstanceId] = useState("");
  const [catalogImportAgentScopeId, setCatalogImportAgentScopeId] = useState("");
  const [selectedCatalogExportItemIds, setSelectedCatalogExportItemIds] = useState<string[]>([]);
  const [orderItemId, setOrderItemId] = useState("");
  const [orderSkuId, setOrderSkuId] = useState("");
  const [orderQuantity, setOrderQuantity] = useState("1");
  const [orderCustomerName, setOrderCustomerName] = useState("");
  const [orderCustomerPhone, setOrderCustomerPhone] = useState("");
  const [orderCustomerDocument, setOrderCustomerDocument] = useState("");
  const [orderCustomerEmail, setOrderCustomerEmail] = useState("");
  const [orderDestinationCep, setOrderDestinationCep] = useState("");
  const [orderDestinationAddress, setOrderDestinationAddress] = useState("");
  const [orderShippingTotal, setOrderShippingTotal] = useState("");
  const [orderTotal, setOrderTotal] = useState("");
  const [orderPaymentMethod, setOrderPaymentMethod] = useState("");
  const [orderShippingMethod, setOrderShippingMethod] = useState("");
  const [orderInternalNotes, setOrderInternalNotes] = useState("");
  const [orderStatus, setOrderStatus] = useState<SalesCatalogOrderStatus>("pending_payment");
  const [orderPaymentStatus, setOrderPaymentStatus] = useState<SalesCatalogPaymentStatus>("pending");
  const [orderFulfillmentStatus, setOrderFulfillmentStatus] = useState<SalesCatalogFulfillmentStatus>("pending");
  const [creating, setCreating] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [creatingPaymentSessionId, setCreatingPaymentSessionId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [exportingWhatsappCatalog, setExportingWhatsappCatalog] = useState(false);
  const [catalogImportJobs, setCatalogImportJobs] = useState<ClientSalesCatalogImportJob[]>([]);
  const [loadingCatalogImports, setLoadingCatalogImports] = useState(false);
  const [creatingCatalogImport, setCreatingCatalogImport] = useState(false);
  const [savingCatalogImportId, setSavingCatalogImportId] = useState<string | null>(null);
  const [publishingCatalogImportId, setPublishingCatalogImportId] = useState<string | null>(null);
  const [cancelingCatalogImportId, setCancelingCatalogImportId] = useState<string | null>(null);
  const [deletingCatalogImportId, setDeletingCatalogImportId] = useState<string | null>(null);
  const [catalogImportSourceKind, setCatalogImportSourceKind] = useState<SalesCatalogImportSourceKind>(defaultCatalogImportPlatformOption.sourceKind);
  const [catalogImportSourcePlatform, setCatalogImportSourcePlatform] = useState<SalesCatalogImportPlatform>("auto");
  const [catalogImportTargetMode, setCatalogImportTargetMode] = useState<SalesCatalogImportTargetMode>("connectyhub_checkout");
  const [catalogImportDefaultDestination, setCatalogImportDefaultDestination] = useState<SalesCatalogImportDestination>("connectyhub_checkout");
  const [catalogImportTitle, setCatalogImportTitle] = useState("");
  const [catalogImportText, setCatalogImportText] = useState("");
  const [catalogImportFiles, setCatalogImportFiles] = useState<File[]>([]);
  const [catalogImportPatches, setCatalogImportPatches] = useState<CatalogImportPatchMap>({});
  const [catalogImportJobNotices, setCatalogImportJobNotices] = useState<Record<string, Notice>>({});
  const [catalogImportMonitor, setCatalogImportMonitor] = useState<CatalogImportMonitorState | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [visibilityId, setVisibilityId] = useState<string | null>(null);
  const [confirmWhatsappRemoveId, setConfirmWhatsappRemoveId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const visibleItems = useMemo(
    () => items.filter((item) => !selectedCompanyId || item.companyId === selectedCompanyId),
    [items, selectedCompanyId],
  );
  const cartIncreaseProducts = useMemo(
    () => visibleItems.filter((item) => (
      item.status === "active"
      && item.salesDestination === "connectyhub_checkout"
      && Boolean(item.price)
    )),
    [visibleItems],
  );
  const visibleWhatsappCatalogItems = useMemo(
    () => visibleItems.filter((item) => item.source === "whatsapp_catalog"),
    [visibleItems],
  );
  const visibleOrders = useMemo(
    () => orders.filter((order) => !selectedCompanyId || order.companyId === selectedCompanyId),
    [orders, selectedCompanyId],
  );
  const visiblePaymentSessions = useMemo(
    () => paymentSessions.filter((session) => !selectedCompanyId || session.companyId === selectedCompanyId),
    [paymentSessions, selectedCompanyId],
  );
  const visibleWhatsappInstances = useMemo(
    () => whatsappInstances.filter((instance) => !selectedCompanyId || instance.companyId === selectedCompanyId),
    [selectedCompanyId, whatsappInstances],
  );
  const connectedWhatsappInstances = useMemo(
    () => visibleWhatsappInstances.filter((instance) => instance.status === "connected" && instance.tokenReady),
    [visibleWhatsappInstances],
  );
  const selectedCatalogImportInstance = connectedWhatsappInstances.find((instance) => instance.id === selectedCatalogImportInstanceId) ?? connectedWhatsappInstances[0] ?? null;
  const selectedCatalogExportInstance = connectedWhatsappInstances.find((instance) => instance.id === selectedCatalogExportInstanceId) ?? connectedWhatsappInstances[0] ?? null;
  const selectedCatalogImportAgentScope = connectedWhatsappInstances.find((instance) => instance.id === catalogImportAgentScopeId) ?? null;
  const selectedCatalogExportItems = useMemo(
    () => visibleWhatsappCatalogItems.filter((item) => selectedCatalogExportItemIds.includes(item.id)),
    [selectedCatalogExportItemIds, visibleWhatsappCatalogItems],
  );
  const monitoredCatalogImportJob = useMemo(
    () => catalogImportMonitor?.jobId
      ? catalogImportJobs.find((job) => job.id === catalogImportMonitor.jobId) ?? null
      : null,
    [catalogImportJobs, catalogImportMonitor],
  );
  const filteredOrders = useMemo(
    () => orderFlowFilter === "all" ? visibleOrders : visibleOrders.filter((order) => order.commercialFlowType === orderFlowFilter),
    [orderFlowFilter, visibleOrders],
  );
  const filteredPaymentSessions = useMemo(
    () => paymentFlowFilter === "all" ? visiblePaymentSessions : visiblePaymentSessions.filter((session) => session.commercialFlowType === paymentFlowFilter),
    [paymentFlowFilter, visiblePaymentSessions],
  );
  const stats = useMemo(() => {
    const active = visibleItems.filter((item) => item.status === "active").length;
    const ready = visibleItems.filter((item) => item.readiness === "ready").length;
    const media = visibleItems.reduce((total, item) => total + item.media.length, 0);
    const whatsapp = visibleItems.filter((item) => item.source === "whatsapp_catalog").length;
    const orderCount = visibleOrders.length;
    const clientDirectOrders = visibleOrders.filter((order) => order.commercialFlowType === "client_direct").length;
    const connectyHubResaleOrders = visibleOrders.filter((order) => order.commercialFlowType === "connectyhub_resale").length;
    const connectyHubDirectOrders = visibleOrders.filter((order) => order.commercialFlowType === "connectyhub_direct").length;
    const commissionOrders = visibleOrders.filter((order) => order.commissionEligible).length;

    return { active, ready, media, whatsapp, orderCount, clientDirectOrders, connectyHubResaleOrders, connectyHubDirectOrders, commissionOrders };
  }, [visibleItems, visibleOrders]);
  const commerceSummary = useMemo(
    () => buildCommerceSummary(visibleOrders, visiblePaymentSessions),
    [visibleOrders, visiblePaymentSessions],
  );
  const selectedCompany = companies.find((company) => company.id === selectedCompanyId) ?? null;
  const selectedSettings = useMemo(
    () => settings.find((entry) => entry.companyId === selectedCompanyId) ?? null,
    [settings, selectedCompanyId],
  );
  const selectedShippingSettings = useMemo(
    () => shippingSettings.find((entry) => entry.companyId === selectedCompanyId) ?? null,
    [shippingSettings, selectedCompanyId],
  );
  const abandonedCheckoutMinutes = selectedSettings?.orderPolicy.abandonedCartMinutes ?? defaultSalesCatalogAbandonedCheckoutMinutes;
  const checkoutRecords = useMemo(
    () => buildSalesCatalogCheckoutRecords(visibleOrders, visiblePaymentSessions, abandonedCheckoutMinutes),
    [abandonedCheckoutMinutes, visibleOrders, visiblePaymentSessions],
  );
  const filteredCheckoutRecords = useMemo(
    () => checkoutStageFilter === "all"
      ? checkoutRecords
      : checkoutRecords.filter((record) => record.status.stage === checkoutStageFilter),
    [checkoutRecords, checkoutStageFilter],
  );
  const checkoutSummary = useMemo(() => buildCheckoutStageSummary(checkoutRecords), [checkoutRecords]);
  const activeCartIncreaseCount = settingsDraft.orderBumps.items.filter((item) => item.active).length;
  const categoryRows = useMemo(() => getCategoryRows(settingsDraft.categoriesText), [settingsDraft.categoriesText]);
  const storefrontHomeCategoryOrder = useMemo(
    () => buildHomeCategoryPayload(categoryRows, settingsDraft.storefront.homeCategoryNames),
    [categoryRows, settingsDraft.storefront.homeCategoryNames],
  );
  const storefrontHomeCategoryKeys = useMemo(
    () => new Set(storefrontHomeCategoryOrder.map(normalizeHomeCategoryKey)),
    [storefrontHomeCategoryOrder],
  );
  const storefrontHomeCategoryOrderByKey = useMemo(
    () => new Map(storefrontHomeCategoryOrder.map((categoryName, index) => [normalizeHomeCategoryKey(categoryName), index])),
    [storefrontHomeCategoryOrder],
  );
  const hasConfiguredSettings = Boolean(selectedSettings?.configured);
  const productAttributes = useMemo(
    () => (selectedSettings?.configured ? selectedSettings.attributes : settingsDraft.attributes).filter((attribute) => attribute.values.length > 0),
    [selectedSettings, settingsDraft.attributes],
  );
  const categoryOptions = selectedSettings?.configured ? selectedSettings.categories : parseLines(settingsDraft.categoriesText);
  const configuredCategoryOptions = selectedSettings?.configured ? selectedSettings.categories : [];
  const whatsappCatalogImportJobs = useMemo(
    () => catalogImportJobs.filter((job) => job.sourcePlatform === "whatsapp_catalog"),
    [catalogImportJobs],
  );
  const inventoryEnabled = selectedSettings?.trackInventory ?? settingsDraft.trackInventory;
  const selectedShippingRule = shippingDraft.rules.find((rule) => rule.uf === selectedShippingUf) ?? shippingDraft.rules[0] ?? null;
  const shippingFaixasAvailable = Boolean(shippingDraft.shippingEnabled && selectedShippingRule?.active);
  const effectiveShippingSub: CatalogShippingSub = shippingSub === "faixas" && !shippingFaixasAvailable ? "entrega" : shippingSub === "cep" && !shippingDraft.shippingEnabled ? "entrega" : shippingSub;
  const selectedOrderItem = visibleItems.find((item) => item.id === orderItemId) ?? null;
  const canCreate = Boolean(
    selectedCompanyId
    && title.trim()
    && description.trim()
    && (salesDestination !== "external_site" || productUrl.trim())
    && !creating,
  );
  const canImportWhatsappCatalog = Boolean(selectedCompanyId && selectedCatalogImportInstance && configuredCategoryOptions.length > 0 && !importing);
  const canExportWhatsappCatalog = Boolean(selectedCompanyId && selectedCatalogExportInstance && selectedCatalogExportItems.length > 0 && !exportingWhatsappCatalog);
  const canCalculateQuote = Boolean(shippingDraft.shippingEnabled && selectedCompanyId && quoteItemId && cleanCep(quoteCep) && !calculatingQuote);
  const canCreateOrder = Boolean(selectedCompanyId && orderItemId && (orderCustomerName.trim() || orderCustomerPhone.trim()) && !creatingOrder);
  const selectedLocalDeliveryZone = shippingDraft.localDeliveryZones.find((zone) => zone.id === selectedLocalDeliveryZoneId)
    ?? shippingDraft.localDeliveryZones[0]
    ?? null;

  useEffect(() => {
    const tabFromUrl = (Object.entries(catalogTabSlugs).find(([, slug]) => slug === readPanelTabParam("aba"))?.[0] ?? null) as CatalogTab | null;
    const subFromUrl = readPanelTabParam("sub");
    if (!tabFromUrl) return;
    const timeoutId = window.setTimeout(() => {
      setActiveTab(tabFromUrl);
      if (subFromUrl && catalogSubValues[tabFromUrl]?.includes(subFromUrl)) {
        if (tabFromUrl === "setup") setSetupSub(subFromUrl as CatalogSetupSub);
        if (tabFromUrl === "shipping") setShippingSub(subFromUrl as CatalogShippingSub);
        if (tabFromUrl === "products") setProductsSub(subFromUrl as CatalogProductsSub);
        if (tabFromUrl === "orders") setOrdersSub(subFromUrl as CatalogOrdersSub);
      }
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    const sub = activeTab === "setup" ? setupSub : activeTab === "shipping" ? shippingSub : activeTab === "products" ? productsSub : activeTab === "orders" ? ordersSub : null;
    writePanelTabParams({ aba: catalogTabSlugs[activeTab], sub });
  }, [activeTab, setupSub, shippingSub, productsSub, ordersSub]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");

    if (!payment) return;

    const reason = params.get("reason");
    const timeoutId = window.setTimeout(() => {
      setActiveTab("payments");

      if (payment === "pagbank_connected") {
        setNotice({ tone: "success", message: "PagBank conectado. O agente já pode cobrar por Pix no checkout." });
      }

      if (payment === "pagbank_error") {
        setNotice({ tone: "error", message: getPagBankConnectionErrorMessage(reason) });
      }

      if (payment === "mercado_pago_connected") {
        setNotice({ tone: "success", message: "Mercado Pago conectado. O fluxo está preservado para reativacao futura." });
      }

      if (payment === "mercado_pago_error") {
        setNotice({ tone: "error", message: getMercadoPagoConnectionErrorMessage(reason) });
      }
    }, 0);

    params.delete("payment");
    params.delete("reason");
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);

    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const response = await fetch("/api/dashboard/sales-catalog/maps/config", { cache: "no-store" });
        const data = await response.json().catch(() => null) as GoogleMapsConfig | null;

        if (!active) return;

        setGoogleMapsConfig(response.ok && data
          ? data
          : {
              browserApiKey: "",
              mapId: null,
              configured: false,
              serverConfigured: false,
              error: "Não foi possível carregar a configuração do Google Maps.",
            });
      } catch {
        if (!active) return;

        setGoogleMapsConfig({
          browserApiKey: "",
          mapId: null,
          configured: false,
          serverConfigured: false,
          error: "Google Maps ainda não configurado.",
        });
      } finally {
        if (active) {
          setLoadingGoogleMapsConfig(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedCompanyId) {
      return;
    }

    let cancelled = false;

    async function loadImports() {
      setLoadingCatalogImports(true);

      try {
        const response = await fetch(`/api/dashboard/sales-catalog/imports?companyId=${encodeURIComponent(selectedCompanyId)}&processQueued=1`);
        const data = await response.json().catch(() => null) as { importJobs?: ClientSalesCatalogImportJob[]; error?: string } | null;

        if (cancelled) return;

        if (!response.ok || !data?.importJobs) {
          throw new Error(data?.error ?? "Não foi possível carregar importacoes.");
        }

        setCatalogImportJobs(data.importJobs);
      } catch (error) {
        if (!cancelled) {
          setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao carregar importacoes." });
        }
      } finally {
        if (!cancelled) {
          setLoadingCatalogImports(false);
        }
      }
    }

    void loadImports();

    return () => {
      cancelled = true;
    };
  }, [selectedCompanyId]);

  useEffect(() => {
    const hasQueuedImport = catalogImportJobs.some((job) => job.status === "uploaded" || job.status === "extracting");
    if (!selectedCompanyId || activeTab !== "products" || !hasQueuedImport) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/dashboard/sales-catalog/imports?companyId=${encodeURIComponent(selectedCompanyId)}&processQueued=1`);
          const data = await response.json().catch(() => null) as { importJobs?: ClientSalesCatalogImportJob[] } | null;

          if (response.ok && data?.importJobs) {
            setCatalogImportJobs(data.importJobs);
          }
        } catch {
          return;
        }
      })();
    }, 3500);

    return () => window.clearInterval(intervalId);
  }, [activeTab, catalogImportJobs, selectedCompanyId]);

  useEffect(() => {
    if (!catalogImportMonitor?.open || catalogImportMonitor.previewItems.length <= catalogImportMonitor.visiblePreviewCount) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setCatalogImportMonitor((current) => {
        if (!current?.open || current.previewItems.length <= current.visiblePreviewCount) return current;

        return {
          ...current,
          visiblePreviewCount: Math.min(current.previewItems.length, current.visiblePreviewCount + 1),
        };
      });
    }, 420);

    return () => window.clearInterval(intervalId);
  }, [catalogImportMonitor?.open, catalogImportMonitor?.previewItems.length, catalogImportMonitor?.visiblePreviewCount]);

  function changeCompany(companyId: string) {
    const nextSettings = settings.find((entry) => entry.companyId === companyId) ?? null;
    const nextShippingSettings = shippingSettings.find((entry) => entry.companyId === companyId) ?? null;
    const nextCompanyLocations = companyLocationsByCompanyId[companyId] ?? [];
    setSelectedCompanyId(companyId);
    setCheckoutStageFilter("all");
    setSettingsDraft(buildSettingsDraft(nextSettings));
    setShippingDraft(buildShippingDraft(nextShippingSettings));
    setCompanyLocationDrafts(toCompanyLocationDrafts(nextCompanyLocations));
    setSelectedShippingUf(nextShippingSettings?.rules.find((rule) => rule.active)?.uf ?? "SP");
    setSelectedLocalDeliveryZoneId(resolveInitialLocalDeliveryZoneId(nextShippingSettings));
    setSelectedAttributes({});
    setSkuDrafts([]);
    setEditingItemId(null);
    setProductFormTab("essential");
    setQuoteItemId("");
    setQuoteCep("");
    setQuoteResult(null);
    setOrderItemId("");
    setOrderSkuId("");
    setOrderTotal("");
    setCatalogImportTitle("");
    setCatalogImportText("");
    setCatalogImportFiles([]);
    setCatalogImportPatches({});
    setCatalogImportJobNotices({});
    setCatalogImportMonitor(null);
    setSelectedCatalogImportInstanceId("");
    setSelectedCatalogExportInstanceId("");
    setCatalogImportAgentScopeId("");
    setSelectedCatalogExportItemIds([]);
    setCategoryIconPicker(null);
  }

  function applyBusinessTemplate(value: SalesCatalogBusinessType) {
    setSettingsDraft((current) => ({
      ...current,
      businessType: value,
    }));
  }

  function updateAttribute(attributeId: string, patch: Partial<SalesCatalogAttribute>) {
    setSettingsDraft((current) => ({
      ...current,
      attributes: current.attributes.map((attribute) => (
        attribute.id === attributeId
          ? {
              ...attribute,
              ...patch,
              id: patch.name ? createAttributeId(patch.name) : attribute.id,
            }
          : attribute
      )),
    }));
  }

  function addAttribute() {
    setSettingsDraft((current) => {
      const index = current.attributes.length + 1;
      return {
        ...current,
        attributes: [
          ...current.attributes,
          { id: `atributo_${index}`, name: `Variação ${index}`, values: ["Opção 1"], required: false },
        ],
      };
    });
  }

  function removeAttribute(attributeId: string) {
    setSettingsDraft((current) => ({
      ...current,
      attributes: current.attributes.filter((attribute) => attribute.id !== attributeId),
    }));
  }

  function setCategoryRows(rows: string[]) {
    setSettingsDraft((current) => ({
      ...current,
      categoriesText: rows.map((row) => row.replace(/\s+/g, " ").slice(0, 80)).join("\n").slice(0, 1400),
    }));
  }

  function updateCategoryRow(index: number, value: string) {
    const previousCategory = cleanCategoryIconKey(categoryRows[index] ?? "");
    const nextCategory = cleanCategoryIconKey(value);
    const rows = [...categoryRows];
    rows[index] = value;
    setSettingsDraft((current) => {
      const categoryIcons = { ...current.storefront.categoryIcons };
      let homeCategoryNames = current.storefront.homeCategoryNames;
      if (previousCategory && nextCategory && previousCategory !== nextCategory && categoryIcons[previousCategory] && !categoryIcons[nextCategory]) {
        categoryIcons[nextCategory] = categoryIcons[previousCategory];
        delete categoryIcons[previousCategory];
      }
      if (previousCategory && nextCategory && previousCategory !== nextCategory) {
        const previousKey = normalizeHomeCategoryKey(previousCategory);
        const nextKey = normalizeHomeCategoryKey(nextCategory);
        homeCategoryNames = current.storefront.homeCategoryNames.map((entry) => (
          normalizeHomeCategoryKey(entry) === previousKey ? nextCategory : entry
        ));
        if (homeCategoryNames.some((entry) => normalizeHomeCategoryKey(entry) === nextKey)) {
          homeCategoryNames = Array.from(new Map(homeCategoryNames.map((entry) => [normalizeHomeCategoryKey(entry), entry])).values());
        }
      }

      return {
        ...current,
        categoriesText: rows.map((row) => row.replace(/\s+/g, " ").slice(0, 80)).join("\n").slice(0, 1400),
        storefront: {
          ...current.storefront,
          categoryIcons,
          homeCategoryNames,
        },
      };
    });
  }

  function addCategoryRow(value = "") {
    const nextValue = value || `Categoria ${categoryRows.length + 1}`;
    setCategoryRows([...categoryRows, nextValue]);
  }

  function removeCategoryRow(index: number) {
    const category = cleanCategoryIconKey(categoryRows[index] ?? "");
    const rows = categoryRows.filter((_, rowIndex) => rowIndex !== index);
    setSettingsDraft((current) => {
      const categoryIcons = { ...current.storefront.categoryIcons };
      if (category) {
        delete categoryIcons[category];
      }

      const nextRows = rows.length > 0 ? rows : [""];
      return {
        ...current,
        categoriesText: nextRows.map((row) => row.replace(/\s+/g, " ").slice(0, 80)).join("\n").slice(0, 1400),
        storefront: {
          ...current.storefront,
          categoryIcons,
          homeCategoryNames: category
            ? current.storefront.homeCategoryNames.filter((entry) => normalizeHomeCategoryKey(entry) !== normalizeHomeCategoryKey(category))
            : current.storefront.homeCategoryNames,
        },
      };
    });
  }

  function toggleHomeCategory(categoryName: string, selected: boolean) {
    const category = cleanCategoryIconKey(categoryName);
    if (!category) return;

    setSettingsDraft((current) => {
      const key = normalizeHomeCategoryKey(category);
      const existing = current.storefront.homeCategoryNames.filter((entry) => normalizeHomeCategoryKey(entry) !== key);

      return {
        ...current,
        storefront: {
          ...current.storefront,
          homeCategoryNames: selected ? [...existing, category] : existing,
        },
      };
    });
  }

  function moveHomeCategory(categoryName: string, direction: -1 | 1) {
    const category = cleanCategoryIconKey(categoryName);
    if (!category) return;

    setSettingsDraft((current) => {
      const orderedCategories = buildHomeCategoryPayload(
        getCategoryRows(current.categoriesText).map(cleanCategoryIconKey).filter(Boolean),
        current.storefront.homeCategoryNames,
      );
      const currentIndex = orderedCategories.findIndex((entry) => normalizeHomeCategoryKey(entry) === normalizeHomeCategoryKey(category));
      if (currentIndex < 0) return current;

      const nextIndex = Math.max(0, Math.min(orderedCategories.length - 1, currentIndex + direction));
      if (nextIndex === currentIndex) return current;

      const nextCategories = [...orderedCategories];
      const [movedCategory] = nextCategories.splice(currentIndex, 1);
      nextCategories.splice(nextIndex, 0, movedCategory);

      return {
        ...current,
        storefront: {
          ...current.storefront,
          homeCategoryNames: nextCategories,
        },
      };
    });
  }

  function reorderHomeCategory(sourceCategoryName: string, targetCategoryName: string) {
    const sourceCategory = cleanCategoryIconKey(sourceCategoryName);
    const targetCategory = cleanCategoryIconKey(targetCategoryName);
    if (!sourceCategory || !targetCategory || sourceCategory === targetCategory) return;

    setSettingsDraft((current) => {
      const orderedCategories = buildHomeCategoryPayload(
        getCategoryRows(current.categoriesText).map(cleanCategoryIconKey).filter(Boolean),
        current.storefront.homeCategoryNames,
      );
      const sourceKey = normalizeHomeCategoryKey(sourceCategory);
      const targetKey = normalizeHomeCategoryKey(targetCategory);
      const sourceIndex = orderedCategories.findIndex((entry) => normalizeHomeCategoryKey(entry) === sourceKey);
      const targetIndex = orderedCategories.findIndex((entry) => normalizeHomeCategoryKey(entry) === targetKey);

      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return current;

      const nextCategories = [...orderedCategories];
      const [movedCategory] = nextCategories.splice(sourceIndex, 1);
      const nextTargetIndex = nextCategories.findIndex((entry) => normalizeHomeCategoryKey(entry) === targetKey);
      nextCategories.splice(Math.max(0, nextTargetIndex), 0, movedCategory);

      return {
        ...current,
        storefront: {
          ...current.storefront,
          homeCategoryNames: nextCategories,
        },
      };
    });
  }

  function handleHomeCategoryDragStart(event: DragEvent<HTMLDivElement>, categoryName: string) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", cleanCategoryIconKey(categoryName));
  }

  function handleHomeCategoryDragOver(event: DragEvent<HTMLDivElement>, enabled: boolean) {
    if (!enabled) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function handleHomeCategoryDrop(event: DragEvent<HTMLDivElement>, categoryName: string) {
    event.preventDefault();
    const sourceCategory = event.dataTransfer.getData("text/plain");
    reorderHomeCategory(sourceCategory, categoryName);
  }

  function updateCategoryIcon(categoryName: string, iconId: string) {
    const category = cleanCategoryIconKey(categoryName);
    if (!category) return;

    setSettingsDraft((current) => ({
      ...current,
      storefront: {
        ...current.storefront,
        categoryIcons: {
          ...current.storefront.categoryIcons,
          [category]: resolveSalesCatalogCategoryIconId(category, iconId),
        },
      },
    }));
  }

  function openCategoryIconPicker(categoryName: string) {
    const category = cleanCategoryIconKey(categoryName);
    if (!category) return;

    setCategoryIconPicker(category);
  }

  function updateOrderPolicy(patch: Partial<SalesCatalogOrderPolicy>) {
    setSettingsDraft((current) => ({
      ...current,
      orderPolicy: { ...current.orderPolicy, ...patch },
    }));
  }

  function toggleLeadDataField(field: SalesCatalogLeadDataField) {
    setSettingsDraft((current) => {
      const exists = current.leadDataPolicy.requiredFields.includes(field);
      return {
        ...current,
        leadDataPolicy: {
          ...current.leadDataPolicy,
          requiredFields: exists
            ? current.leadDataPolicy.requiredFields.filter((item) => item !== field)
            : [...current.leadDataPolicy.requiredFields, field],
        },
      };
    });
  }

  function updateLeadDataPolicy(patch: Partial<ClientSalesCatalogSettings["leadDataPolicy"]>) {
    setSettingsDraft((current) => ({
      ...current,
      leadDataPolicy: { ...current.leadDataPolicy, ...patch },
    }));
  }

  function updateOrderBumpSettings(patch: Partial<SalesCatalogOrderBumpSettings>) {
    setSettingsDraft((current) => ({
      ...current,
      orderBumps: { ...current.orderBumps, ...patch },
    }));
  }

  function toggleCartIncreaseProduct(product: ClientSalesCatalogItem) {
    setSettingsDraft((current) => {
      const exists = current.orderBumps.items.some((item) => item.productId === product.id);
      const items = exists
        ? current.orderBumps.items.filter((item) => item.productId !== product.id)
        : [
            ...current.orderBumps.items,
            {
              productId: product.id,
              active: true,
              badge: product.highlightLabel ?? "Aumento de carrinho",
              title: product.title,
              description: product.description.slice(0, 180),
              triggerText: null,
            },
          ].slice(0, 12);

      return {
        ...current,
        orderBumps: {
          ...current.orderBumps,
          enabled: true,
          items,
        },
      };
    });
  }

  function updateCartIncreaseItem(
    productId: string,
    patch: Partial<SalesCatalogOrderBumpSettings["items"][number]>,
  ) {
    setSettingsDraft((current) => ({
      ...current,
      orderBumps: {
        ...current.orderBumps,
        items: current.orderBumps.items.map((item) => (
          item.productId === productId ? { ...item, ...patch } : item
        )),
      },
    }));
  }

  function removeCartIncreaseItem(productId: string) {
    setSettingsDraft((current) => ({
      ...current,
      orderBumps: {
        ...current.orderBumps,
        items: current.orderBumps.items.filter((item) => item.productId !== productId),
      },
    }));
  }

  function toggleSelectedAttribute(attribute: SalesCatalogAttribute, value: string) {
    setSelectedAttributes((current) => {
      const values = current[attribute.id] ?? [];
      const exists = values.includes(value);
      const nextValues = exists ? values.filter((item) => item !== value) : [...values, value];
      return {
        ...current,
        [attribute.id]: nextValues,
      };
    });
  }

  function addSkuDraft() {
    setSkuDrafts((current) => [
      ...current,
      buildEmptySkuDraft({
        index: current.length + 1,
        title,
        price,
        salePrice,
        inventoryStatus,
        stockQuantity,
        lowStockThreshold,
        weightGrams,
        selectedAttributes: buildSelectedItemAttributes(productAttributes, selectedAttributes),
      }),
    ]);
  }

  function updateSkuDraft(index: number, patch: Partial<SkuDraft>) {
    setSkuDrafts((current) => current.map((sku, skuIndex) => (
      skuIndex === index ? { ...sku, ...patch } : sku
    )));
  }

  function removeSkuDraft(index: number) {
    setSkuDrafts((current) => current.filter((_, skuIndex) => skuIndex !== index));
  }

  async function createOrderPaymentSession(order: ClientSalesCatalogOrder) {
    if (creatingPaymentSessionId) return;

    setCreatingPaymentSessionId(order.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_payment_session",
          companyId: order.companyId,
          orderId: order.id,
          amount: order.total,
          payerEmail: order.customerEmail,
        }),
      });
      const data = await response.json().catch(() => null) as {
        session?: ClientSalesCatalogPaymentSession;
        checkoutUrl?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.session) {
        throw new Error(data?.error ?? "Não foi possível gerar Pix para este pedido.");
      }

      setPaymentSessions((current) => [data.session!, ...current.filter((session) => session.id !== data.session!.id)]);
      setOrders((current) => current.map((entry) => (
        entry.id === order.id
          ? { ...entry, latestPaymentSessionId: data.session!.id, paymentMethod: `Pix ${formatPaymentProviderLabel(data.session!.provider)}`, paymentStatus: "pending", status: "pending_payment" }
          : entry
      )));
      setNotice({ tone: "success", message: "Pix gerado. O link de checkout já pode ser enviado no WhatsApp." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao gerar Pix." });
    } finally {
      setCreatingPaymentSessionId(null);
    }
  }

  async function saveSettings() {
    if (!selectedCompanyId || savingSettings) return;

    setSavingSettings(true);
    setNotice(null);

    try {
      const categories = parseLines(settingsDraft.categoriesText);
      const categoryIcons = buildCategoryIconPayload(categories, settingsDraft.storefront.categoryIcons);
      const homeCategoryNames = buildHomeCategoryPayload(categories, settingsDraft.storefront.homeCategoryNames);
      const attributes = settingsDraft.attributes
        .map((attribute) => ({
          ...attribute,
          name: attribute.name.trim().slice(0, 50),
          id: createAttributeId(attribute.name),
          values: sanitizeList(attribute.values),
        }))
        .filter((attribute) => attribute.name && attribute.values.length > 0)
        .slice(0, 12);
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_catalog_settings",
          expectedUpdatedAt: selectedSettings?.updatedAt ?? null,
          companyId: selectedCompanyId,
          businessType: settingsDraft.businessType,
          categories,
          attributes,
          storefront: {
            publicDisplayName: cleanInput(settingsDraft.storefront.publicDisplayName, 80),
            heroTitle: cleanInput(settingsDraft.storefront.heroTitle, 120),
            heroHighlight: cleanInput(settingsDraft.storefront.heroHighlight, 90),
            heroSubtitle: cleanInput(settingsDraft.storefront.heroSubtitle, 180),
            headerText: cleanInput(settingsDraft.storefront.heroTitle || settingsDraft.storefront.headerText, 140),
            footerText: cleanInput(settingsDraft.storefront.footerText, 320),
            footerContactText: cleanInput(settingsDraft.storefront.footerContactText, 180),
            primaryColor: settingsDraft.storefront.primaryColor,
            textColor: settingsDraft.storefront.textColor,
            buttonColor: settingsDraft.storefront.buttonColor,
            buttonTextColor: settingsDraft.storefront.buttonTextColor,
            cardTextColor: settingsDraft.storefront.cardTextColor,
            offerTextColor: settingsDraft.storefront.offerTextColor,
            heroTitleColor: settingsDraft.storefront.heroTitleColor,
            heroHighlightColor: settingsDraft.storefront.heroHighlightColor,
            categoryStripColor: settingsDraft.storefront.categoryStripColor,
            categoryIconColor: settingsDraft.storefront.categoryIconColor,
            bodyFont: settingsDraft.storefront.bodyFont,
            headingFont: settingsDraft.storefront.headingFont,
            homeCategoryNames,
            categoryIcons,
          },
          trackInventory: settingsDraft.trackInventory,
          variationMedia: settingsDraft.variationMedia,
          paymentMethods: settingsDraft.paymentMethods.map((method) => ({
            id: method.id,
            label: method.label,
            enabled: method.enabled,
            instructions: cleanInput(method.instructions, 240),
            requiresProof: method.requiresProof,
          })),
          pagBank: {
            enabledMethods: settingsDraft.pagBank.enabledMethods,
            maxInstallments: clampNumber(settingsDraft.pagBank.maxInstallments, 1, 12),
            interestFreeInstallments: clampNumber(settingsDraft.pagBank.interestFreeInstallments, 0, settingsDraft.pagBank.maxInstallments),
            softDescriptor: cleanInput(settingsDraft.pagBank.softDescriptor, 17),
            pixExpirationMinutes: clampNumber(settingsDraft.pagBank.pixExpirationMinutes, 5, 43200),
            checkoutExpirationMinutes: clampNumber(settingsDraft.pagBank.checkoutExpirationMinutes, 5, 43200),
            allowBuyerEdit: settingsDraft.pagBank.allowBuyerEdit,
            recurringEnabled: settingsDraft.pagBank.recurringEnabled,
          },
          asaas: {
            enabledMethods: settingsDraft.asaas.enabledMethods,
            maxInstallments: clampNumber(settingsDraft.asaas.maxInstallments, 1, 21),
            interestFreeInstallments: clampNumber(settingsDraft.asaas.interestFreeInstallments, 0, settingsDraft.asaas.maxInstallments),
            softDescriptor: cleanInput(settingsDraft.asaas.softDescriptor, 17),
            pixExpirationDays: clampNumber(settingsDraft.asaas.pixExpirationDays, 1, 30),
            checkoutExpirationMinutes: clampNumber(settingsDraft.asaas.checkoutExpirationMinutes, 10, 1440),
            boletoDueDays: clampNumber(settingsDraft.asaas.boletoDueDays, 1, 60),
            boletoAutoCancelDays: clampNumber(settingsDraft.asaas.boletoAutoCancelDays, 0, 120),
            allowBuyerEdit: settingsDraft.asaas.allowBuyerEdit,
            recurringEnabled: settingsDraft.asaas.recurringEnabled,
          },
          orderPolicy: {
            operations: settingsDraft.orderPolicy.operations,
            minimumOrderValue: cleanInput(settingsDraft.orderPolicy.minimumOrderValue, 40),
            reservationPolicy: settingsDraft.orderPolicy.reservationPolicy,
            allowOrderWithoutPayment: settingsDraft.orderPolicy.allowOrderWithoutPayment,
            requireHumanConfirmation: settingsDraft.orderPolicy.requireHumanConfirmation,
            askCepBeforeQuote: settingsDraft.orderPolicy.askCepBeforeQuote,
            abandonedCartMinutes: settingsDraft.orderPolicy.abandonedCartMinutes,
            followUpDays: settingsDraft.orderPolicy.followUpDays,
          },
          leadDataPolicy: {
            requiredFields: settingsDraft.leadDataPolicy.requiredFields,
            consentMessage: cleanInput(settingsDraft.leadDataPolicy.consentMessage, 240),
            retentionDays: settingsDraft.leadDataPolicy.retentionDays,
          },
          messageTemplates: settingsDraft.messageTemplates,
          automationSettings: settingsDraft.automationSettings,
          orderBumps: settingsDraft.orderBumps,
          commerceAgent: {
            enabled: settingsDraft.commerceAgent.enabled,
            mode: settingsDraft.commerceAgent.mode,
            surfaces: settingsDraft.commerceAgent.surfaces,
            verticalPlaybook: settingsDraft.commerceAgent.verticalPlaybook,
            maxOffersPerSession: settingsDraft.commerceAgent.maxOffersPerSession,
            allowAutoAddToCart: settingsDraft.commerceAgent.allowAutoAddToCart,
            checkoutQuietMode: settingsDraft.commerceAgent.checkoutQuietMode,
            agentDockLabel: cleanInput(settingsDraft.commerceAgent.agentDockLabel, 60),
          },
        }),
      });
      const data = await response.json().catch(() => null) as {
        settings?: ClientSalesCatalogSettings;
        error?: string;
      } | null;

      if (!response.ok || !data?.settings) {
        throw new Error(data?.error ?? "Não foi possível salvar a configuração.");
      }

      setSettings((current) => [data.settings!, ...current.filter((entry) => entry.companyId !== data.settings!.companyId)]);
      setSettingsDraft(buildSettingsDraft(data.settings));
      setActiveTab("products");
      setNotice({ tone: "success", message: "Configuração do catálogo salva." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao salvar configuração." });
    } finally {
      setSavingSettings(false);
    }
  }

  function updateShippingRule(uf: string, patch: Partial<SalesCatalogShippingRule>) {
    setShippingDraft((current) => ({
      ...current,
      rules: current.rules.map((rule) => (
        rule.uf === uf ? { ...rule, ...patch } : rule
      )),
    }));
  }

  function updateShippingService(uf: string, serviceId: string, patch: Partial<SalesCatalogShippingService>) {
    setShippingDraft((current) => ({
      ...current,
      rules: current.rules.map((rule) => (
        rule.uf === uf
          ? {
              ...rule,
              services: rule.services.map((service) => (
                service.id === serviceId ? { ...service, ...patch } : service
              )),
            }
          : rule
      )),
    }));
  }

  function updateWeightTier(uf: string, serviceId: string, tierId: string, patch: Partial<SalesCatalogShippingWeightTier>) {
    setShippingDraft((current) => ({
      ...current,
      rules: current.rules.map((rule) => (
        rule.uf === uf
          ? {
              ...rule,
              services: rule.services.map((service) => (
                service.id === serviceId
                  ? {
                      ...service,
                      tiers: service.tiers.map((tier) => (
                        tier.id === tierId ? { ...tier, ...patch } : tier
                      )),
                    }
                  : service
              )),
            }
          : rule
      )),
    }));
  }

  function addWeightTier(uf: string, serviceId: string) {
    setShippingDraft((current) => ({
      ...current,
      rules: current.rules.map((rule) => (
        rule.uf === uf
          ? {
              ...rule,
              services: rule.services.map((service) => (
                service.id === serviceId
                  ? {
                      ...service,
                      tiers: [
                        ...service.tiers,
                        {
                          id: `${serviceId}_${Date.now()}`,
                          name: "Nova faixa",
                          active: true,
                          maxWeightGrams: null,
                          price: null,
                          minDays: null,
                          maxDays: null,
                        },
                      ],
                    }
                  : service
              )),
            }
          : rule
      )),
    }));
  }

  function removeWeightTier(uf: string, serviceId: string, tierId: string) {
    setShippingDraft((current) => ({
      ...current,
      rules: current.rules.map((rule) => (
        rule.uf === uf
          ? {
              ...rule,
              services: rule.services.map((service) => (
                service.id === serviceId
                  ? { ...service, tiers: service.tiers.filter((tier) => tier.id !== tierId) }
                  : service
              )),
            }
          : rule
      )),
    }));
  }

  function setLocalDeliveryEnabled(enabled: boolean) {
    let nextSelectedZoneId = selectedLocalDeliveryZoneId;

    setShippingDraft((current) => {
      if (!enabled) {
        return { ...current, localDeliveryEnabled: false };
      }

      if (current.localDeliveryZones.length > 0) {
        nextSelectedZoneId = nextSelectedZoneId || resolvePreferredLocalDeliveryZoneId(current.localDeliveryZones);
        return { ...current, localDeliveryEnabled: true };
      }

      const zone = createLocalDeliveryZone("radius", 0);
      nextSelectedZoneId = zone.id;

      return {
        ...current,
        localDeliveryEnabled: true,
        localDeliveryZones: [zone],
      };
    });

    if (nextSelectedZoneId) {
      setSelectedLocalDeliveryZoneId(nextSelectedZoneId);
    }
  }

  function addLocalDeliveryZone(shape: SalesCatalogLocalDeliveryZoneShape) {
    const zone = createLocalDeliveryZone(shape, shippingDraft.localDeliveryZones.length);

    setShippingDraft((current) => ({
      ...current,
      localDeliveryEnabled: true,
      localDeliveryZones: [...current.localDeliveryZones, zone],
    }));
    setSelectedLocalDeliveryZoneId(zone.id);
  }

  function updateLocalDeliveryZone(zoneId: string, patch: Partial<SalesCatalogLocalDeliveryZone>) {
    setShippingDraft((current) => ({
      ...current,
      localDeliveryZones: current.localDeliveryZones.map((zone) => (
        zone.id === zoneId ? { ...zone, ...patch } : zone
      )),
    }));
  }

  function updateCompanyLocationDraft(index: number, patch: Partial<CompanyLocationDraft>) {
    setCompanyLocationDrafts((current) => current.map((location, locationIndex) => (
      locationIndex === index ? { ...location, ...patch } : location
    )));
  }

  function addCompanyLocationDraft() {
    setCompanyLocationDrafts((current) => [
      ...current,
      {
        ...createEmptyCompanyLocationDraft(),
        label: `Unidade ${current.length + 1}`,
        isPrimary: current.length === 0,
      },
    ].slice(0, 8));
  }

  function removeCompanyLocationDraft(index: number) {
    setCompanyLocationDrafts((current) => {
      const next = current.filter((_, locationIndex) => locationIndex !== index);
      if (next.length === 0) return [createEmptyCompanyLocationDraft()];

      if (!next.some((location) => location.isPrimary)) {
        next[0] = { ...next[0]!, isPrimary: true };
      }

      return next;
    });
  }

  function markCompanyLocationPrimary(index: number) {
    setCompanyLocationDrafts((current) => current.map((location, locationIndex) => ({
      ...location,
      isPrimary: locationIndex === index,
    })));
  }

  function changeLocalDeliveryZoneShape(zoneId: string, shape: SalesCatalogLocalDeliveryZoneShape) {
    setShippingDraft((current) => ({
      ...current,
      localDeliveryZones: current.localDeliveryZones.map((zone) => (
        zone.id === zoneId
          ? {
              ...zone,
              shape,
              radiusKm: shape === "neighborhoods" ? zone.radiusKm : (zone.radiusKm ?? 5),
            }
          : zone
      )),
    }));
  }

  function removeLocalDeliveryZone(zoneId: string) {
    const nextZones = shippingDraft.localDeliveryZones.filter((zone) => zone.id !== zoneId);

    setShippingDraft((current) => {
      const zones = current.localDeliveryZones.filter((zone) => zone.id !== zoneId);

      return {
        ...current,
        localDeliveryEnabled: zones.length > 0 ? current.localDeliveryEnabled : false,
        localDeliveryZones: zones,
      };
    });
    setSelectedLocalDeliveryZoneId(resolvePreferredLocalDeliveryZoneId(nextZones));
  }

  async function calculateQuote() {
    if (!selectedCompanyId || !quoteItemId || calculatingQuote) return;

    setCalculatingQuote(true);
    setNotice(null);
    setQuoteResult(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "calculate_shipping_quote",
          companyId: selectedCompanyId,
          itemId: quoteItemId,
          cep: quoteCep,
        }),
      });
      const data = await response.json().catch(() => null) as ShippingQuoteResult | { error?: string } | null;

      if (!response.ok || !data) {
        throw new Error(data?.error ?? "Não foi possível calcular o frete.");
      }

      setQuoteResult(data as ShippingQuoteResult);
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao calcular frete." });
    } finally {
      setCalculatingQuote(false);
    }
  }

  async function saveShippingSettings() {
    if (!selectedCompanyId || savingShipping) return;

    const normalizedCompanyLocations = normalizeCompanyLocationDraftsForSave(companyLocationDrafts);
    if (normalizedCompanyLocations.length === 0) {
      setNotice({ tone: "error", message: "Localização da empresa obrigatória. Informe uma sede/base ou marque Sem sede fixa." });
      return;
    }

    setSavingShipping(true);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_shipping_settings",
          companyId: selectedCompanyId,
          shippingEnabled: shippingDraft.shippingEnabled,
          localDeliveryEnabled: shippingDraft.localDeliveryEnabled,
          localPickup: shippingDraft.localPickup,
          originCep: shippingDraft.originCep,
          defaultHandlingDays: parseOptionalNumber(shippingDraft.defaultHandlingDays),
          companyLocations: normalizedCompanyLocations,
          rules: shippingDraft.rules.map((rule) => ({
            uf: rule.uf,
            state: rule.state,
            active: rule.active,
            cepStart: cleanCep(rule.cepStart),
            cepEnd: cleanCep(rule.cepEnd),
            price: cleanInput(rule.price, 40),
            minDays: rule.minDays,
            maxDays: rule.maxDays,
            freeShippingThreshold: cleanInput(rule.freeShippingThreshold, 40),
            services: rule.services.map((service) => ({
              id: service.id,
              provider: service.provider,
              name: cleanInput(service.name, 80) ?? service.name,
              active: service.active,
              tiers: service.tiers.map((tier) => ({
                id: tier.id,
                name: cleanInput(tier.name, 80) ?? tier.name,
                active: tier.active,
                maxWeightGrams: tier.maxWeightGrams,
                price: cleanInput(tier.price, 40),
                minDays: tier.minDays,
                maxDays: tier.maxDays,
              })),
            })),
            notes: cleanInput(rule.notes, 160),
          })),
          localDeliveryAuthority: shippingDraft.localDeliveryAuthority,
          localDeliveryZones: shippingDraft.localDeliveryZones.map((zone) => ({
            id: zone.id,
            name: cleanInput(zone.name, 80) ?? zone.name,
            active: zone.active,
            shape: zone.shape,
            priority: zone.priority ?? 0,
            cepStart: zone.cepStart ?? null,
            cepEnd: zone.cepEnd ?? null,
            baseAddress: cleanInput(zone.baseAddress, 220),
            baseLatitude: zone.baseLatitude,
            baseLongitude: zone.baseLongitude,
            radiusKm: zone.radiusKm,
            polygon: zone.polygon.map((point) => ({ lat: point.lat, lng: point.lng })),
            neighborhoods: zone.neighborhoods.map((item) => cleanInput(item, 80)).filter(Boolean),
            cities: zone.cities.map((item) => cleanInput(item, 80)).filter(Boolean),
            price: cleanInput(zone.price, 40),
            minDays: zone.minDays,
            maxDays: zone.maxDays,
            freeDeliveryThreshold: cleanInput(zone.freeDeliveryThreshold, 40),
            orderMinimum: cleanInput(zone.orderMinimum, 40),
            notes: cleanInput(zone.notes, 220),
          })),
        }),
      });
      const data = await response.json().catch(() => null) as {
        shippingSettings?: ClientSalesCatalogShippingSettings;
        companyLocations?: OrganizationLocation[];
        error?: string;
      } | null;

      if (!response.ok || !data?.shippingSettings) {
        throw new Error(data?.error ?? "Não foi possível salvar o frete.");
      }

      setShippingSettings((current) => [
        data.shippingSettings!,
        ...current.filter((entry) => entry.companyId !== data.shippingSettings!.companyId),
      ]);
      if (data.companyLocations) {
        setCompanyLocationsByCompanyId((current) => ({
          ...current,
          [data.shippingSettings!.companyId]: data.companyLocations!,
        }));
        setCompanyLocationDrafts(toCompanyLocationDrafts(data.companyLocations));
      }
      setShippingDraft(buildShippingDraft(data.shippingSettings));
      setSelectedLocalDeliveryZoneId(resolveInitialLocalDeliveryZoneId(data.shippingSettings));
      setNotice({ tone: "success", message: "Entrega, frete e localização salvos para este catálogo." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao salvar frete." });
    } finally {
      setSavingShipping(false);
    }
  }

  async function createItem() {
    if (!canCreate) return;

    const isEditing = Boolean(editingItemId);
    setCreating(true);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.set("companyId", selectedCompanyId);
      if (editingItemId) {
        formData.set("itemId", editingItemId);
        formData.set("keepMediaIds", JSON.stringify(editingMedia.map((media) => media.id)));
      }
      formData.set("title", title);
      formData.set("description", description);
      formData.set("category", category);
      formData.set("highlightLabel", highlightLabel);
      formData.set("storeFeatured", String(storeFeatured));
      formData.set("storeFeaturedRank", storeFeaturedRank);
      formData.set("price", price);
      formData.set("currency", "BRL");
      formData.set("salesDestination", salesDestination);
      formData.set("productUrl", productUrl);
      formData.set("returnAfterDays", returnAfterDays.trim());
      formData.set("returnRepeat", String(returnRepeat));
      formData.set("externalButtonLabel", externalButtonLabel);
      formData.set("salePrice", salePrice);
      formData.set("billingCycle", billingCycle);
      formData.set("billingInterval", billingInterval);
      formData.set("pageFullDescription", pageFullDescription);
      formData.set("pageUsage", pageUsage);
      formData.set("pageShippingInfo", pageShippingInfo);
      formData.set("pageFaq", pageFaq);
      formData.set("pageImportantNotice", pageImportantNotice);
      formData.set("pageQuickDetails", JSON.stringify(pageQuickDetails));
      formData.set("saleStartsAt", saleStartsAt);
      formData.set("saleEndsAt", saleEndsAt);
      formData.set("couponCode", couponCode);
      formData.set("couponDescription", couponDescription);
      formData.set("callToAction", callToAction);
      formData.set("offerNotes", offerNotes);
      formData.set("status", status);
      formData.set("attributes", JSON.stringify(buildSelectedItemAttributes(productAttributes, selectedAttributes)));
      formData.set("skus", JSON.stringify(serializeSkuDrafts(skuDrafts, {
        title,
        price,
        salePrice,
        inventoryStatus,
        stockQuantity,
        lowStockThreshold,
        weightGrams,
        lengthCm,
        widthCm,
        heightCm,
      })));
      formData.set("inventoryStatus", inventoryStatus);
      formData.set("stockQuantity", stockQuantity);
      formData.set("lowStockThreshold", lowStockThreshold);
      formData.set("allowBackorder", String(allowBackorder));
      formData.set("inventoryNotes", inventoryNotes);
      formData.set("foodComposition", JSON.stringify(foodComposition));
      formData.set("fulfillmentMode", fulfillmentMode);
      formData.set("agendaResourceId", agendaResourceId);
    formData.set("schedulingRequired", String(schedulingRequired));
      formData.set("serviceDuration", serviceDuration);
      formData.set("deliveryInstructions", deliveryInstructions);
      formData.set("accessInstructions", accessInstructions);
      formData.set("weightGrams", weightGrams);
      formData.set("lengthCm", lengthCm);
      formData.set("widthCm", widthCm);
      formData.set("heightCm", heightCm);
      formData.set("shippingProfile", shippingProfile);
      formData.set("shippingNotes", shippingNotes);

      for (const file of files) {
        formData.append("files", file);
      }

      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null) as {
        item?: ClientSalesCatalogItem;
        error?: string;
      } | null;

      if (!response.ok || !data?.item) {
        throw new Error(data?.error ?? (isEditing ? "Não foi possível atualizar o item." : "Não foi possível cadastrar o item."));
      }

      setItems((current) => {
        return [data.item!, ...current.filter((item) => item.id !== data.item!.id)];
      });
      publishSalesCatalogUpdated({ companyId: data.item.companyId, itemIds: [data.item.id] });
      resetForm();
      setNotice({ tone: "success", message: isEditing ? "Item atualizado no catálogo." : "Item cadastrado no catálogo." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : isEditing ? "Erro ao atualizar item." : "Erro ao cadastrar item." });
    } finally {
      setCreating(false);
    }
  }

  function selectOrderItem(itemId: string) {
    const item = visibleItems.find((entry) => entry.id === itemId) ?? null;
    setOrderItemId(itemId);
    setOrderSkuId(item?.skus.find((sku) => sku.status === "active")?.id ?? "");
    setOrderTotal(item?.offer.salePrice ?? item?.price ?? "");
    setOrderFulfillmentStatus(item?.fulfillment.schedulingRequired ? "scheduled" : "pending");
  }

  async function applyDestinationToAll() {
    setApplyingDestination(true);
    try {
      const response = await fetch("/api/dashboard/sales-catalog", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "apply_destination_to_all", companyId: selectedCompanyId, destination: suggestedDestination }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) { setNotice({ tone: "error", message: data?.error ?? "Não foi possível aplicar a ação." }); return; }
      applyUpdatedItems(data?.items);
      setNotice({ tone: "success", message: `Ação aplicada a ${data?.items?.length ?? 0} produto(s)${data?.skipped ? `; ${data.skipped} com site externo ou montagem ficaram como estavam` : ""}.` });
    } finally { setApplyingDestination(false); }
  }

  function applyUpdatedItems(updatedItems?: ClientSalesCatalogItem[]) {
    if (!updatedItems?.length) return;

    setItems((current) => {
      const updatesById = new Map(updatedItems.map((item) => [item.id, item]));
      const currentIds = new Set(current.map((item) => item.id));
      const refreshed = current.map((item) => updatesById.get(item.id) ?? item);
      const missing = updatedItems.filter((item) => !currentIds.has(item.id));

      return [...missing, ...refreshed];
    });
  }

  async function createOrder() {
    if (!canCreateOrder) return;

    setCreatingOrder(true);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_order",
          companyId: selectedCompanyId,
          itemId: orderItemId,
          skuId: orderSkuId,
          quantity: parseOptionalNumber(orderQuantity) ?? 1,
          customerName: orderCustomerName,
          customerPhone: orderCustomerPhone,
          customerDocument: orderCustomerDocument,
          customerEmail: orderCustomerEmail,
          destinationCep: orderDestinationCep,
          destinationAddress: orderDestinationAddress,
          shippingTotal: orderShippingTotal,
          total: orderTotal,
          paymentMethod: orderPaymentMethod,
          shippingMethod: orderShippingMethod,
          internalNotes: orderInternalNotes,
          status: orderStatus,
          paymentStatus: orderPaymentStatus,
          fulfillmentStatus: orderFulfillmentStatus,
        }),
      });
      const data = await response.json().catch(() => null) as {
        order?: ClientSalesCatalogOrder;
        items?: ClientSalesCatalogItem[];
        error?: string;
      } | null;

      if (!response.ok || !data?.order) {
        throw new Error(data?.error ?? "Não foi possível criar o pedido.");
      }

      setOrders((current) => [data.order!, ...current.filter((order) => order.id !== data.order!.id)]);
      applyUpdatedItems(data.items);
      resetOrderForm();
      setNotice({ tone: "success", message: "Pedido registrado para acompanhar pelo WhatsApp." });
      setOrdersSub("pedidos");
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao criar pedido." });
    } finally {
      setCreatingOrder(false);
    }
  }

  async function updateOrder(
    order: ClientSalesCatalogOrder,
    patch: Partial<Pick<ClientSalesCatalogOrder, "status" | "paymentStatus" | "fulfillmentStatus">> & { paymentVerificationReference?: string },
  ) {
    if (updatingOrderId) return;

    setUpdatingOrderId(order.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_order_status",
          companyId: order.companyId,
          orderId: order.id,
          status: patch.status,
          paymentStatus: patch.paymentStatus,
          paymentVerificationReference: patch.paymentVerificationReference,
          fulfillmentStatus: patch.fulfillmentStatus,
        }),
      });
      const data = await response.json().catch(() => null) as {
        order?: ClientSalesCatalogOrder;
        items?: ClientSalesCatalogItem[];
        error?: string;
      } | null;

      if (!response.ok || !data?.order) {
        throw new Error(data?.error ?? "Não foi possível atualizar o pedido.");
      }

      setOrders((current) => current.map((entry) => (entry.id === data.order!.id ? data.order! : entry)));
      applyUpdatedItems(data.items);
      setNotice({ tone: "success", message: "Pedido atualizado." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao atualizar pedido." });
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function refreshCatalogImports() {
    if (!selectedCompanyId || loadingCatalogImports) return;

    setLoadingCatalogImports(true);
    setNotice(null);

    try {
      const response = await fetch(`/api/dashboard/sales-catalog/imports?companyId=${encodeURIComponent(selectedCompanyId)}&processQueued=1`);
      const data = await response.json().catch(() => null) as { importJobs?: ClientSalesCatalogImportJob[]; error?: string } | null;

      if (!response.ok || !data?.importJobs) {
        throw new Error(data?.error ?? "Não foi possível carregar importacoes.");
      }

      setCatalogImportJobs(data.importJobs);
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao carregar importacoes." });
    } finally {
      setLoadingCatalogImports(false);
    }
  }

  function updateCatalogImportItem(itemId: string, patch: Omit<SalesCatalogImportItemPatch, "id">) {
    const touchedJob = catalogImportJobs.find((job) => job.items.some((item) => item.id === itemId));
    if (touchedJob) updateCatalogImportJobNotice(touchedJob.id, null);

    setCatalogImportPatches((current) => ({
      ...current,
      [itemId]: {
        ...(current[itemId] ?? { id: itemId }),
        ...patch,
      },
    }));
    setCatalogImportJobs((current) => current.map((job) => ({
      ...job,
      items: job.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    })));
  }

  function handleCatalogImportFiles(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []).slice(0, 6);
    const option = getCatalogImportPlatformOption(catalogImportSourcePlatform);
    const invalidFiles = getInvalidCatalogImportFiles(selectedFiles, option);

    if (invalidFiles.length > 0) {
      setCatalogImportFiles([]);
      setNotice({
        tone: "warning",
        message: `${option.label} aceita ${option.fileTypeLabel}. Revise: ${invalidFiles.slice(0, 3).map((file) => file.name).join(", ")}.`,
      });
      event.currentTarget.value = "";
      return;
    }

    setCatalogImportFiles(selectedFiles);
    setCatalogImportSourceKind(resolveCatalogImportSourceKind(option, selectedFiles));
  }

  function handleCatalogImportSourcePlatform(value: SalesCatalogImportPlatform) {
    setCatalogImportSourcePlatform(value);
    const option = getCatalogImportPlatformOption(value);
    const invalidFiles = getInvalidCatalogImportFiles(catalogImportFiles, option);

    if (invalidFiles.length > 0) {
      setCatalogImportFiles([]);
      setNotice({
        tone: "warning",
        message: `${option.label} usa ${option.fileTypeLabel}. Removi o anexo atual para evitar importação errada.`,
      });
    }

    setCatalogImportSourceKind(resolveCatalogImportSourceKind(option, invalidFiles.length > 0 ? [] : catalogImportFiles));

    if (!catalogImportTitle.trim() && option.defaultTitle) {
      setCatalogImportTitle(option.defaultTitle);
    }
  }

  function handleCatalogImportTargetMode(value: SalesCatalogImportTargetMode) {
    setCatalogImportTargetMode(value);

    if (value === "connectyhub_checkout") {
      setCatalogImportDefaultDestination("connectyhub_checkout");
    } else if (value === "external_site") {
      setCatalogImportDefaultDestination("external_site");
    }
  }

  async function createCatalogImport() {
    if (!selectedCompanyId || creatingCatalogImport) return;

    if (catalogImportFiles.length === 0) {
      setNotice({ tone: "warning", message: "Anexe um arquivo legivel para importar produtos com IA." });
      return;
    }

    if (catalogImportSourceKind === "site") {
      setNotice({ tone: "warning", message: "Importação por link foi desativada. Anexe um arquivo do catálogo." });
      return;
    }

    const selectedPlatform = getCatalogImportPlatformOption(catalogImportSourcePlatform);
    const invalidFiles = getInvalidCatalogImportFiles(catalogImportFiles, selectedPlatform);
    if (invalidFiles.length > 0) {
      setNotice({
        tone: "warning",
        message: `${selectedPlatform.label} aceita ${selectedPlatform.fileTypeLabel}. Troque o arquivo antes de importar.`,
      });
      return;
    }
    const importSourceKind = resolveCatalogImportSourceKind(selectedPlatform, catalogImportFiles);
    const monitorTitle = catalogImportTitle.trim() || selectedPlatform.defaultTitle || "Importação de produtos";

    setCreatingCatalogImport(true);
    setNotice(null);
    setCatalogImportMonitor({
      open: true,
      jobId: null,
      title: monitorTitle,
      sourcePlatform: catalogImportSourcePlatform,
      sourceKind: importSourceKind,
      status: "preparing",
      message: "Lendo o arquivo e preparando a importação.",
      previewItems: [],
      visiblePreviewCount: 0,
      errorMessage: null,
      startedAt: Date.now(),
    });

    try {
      const previewItems = await buildCatalogImportPreviewItems(catalogImportFiles, catalogImportSourcePlatform);

      setCatalogImportMonitor((current) => current?.open ? {
        ...current,
        status: "uploading",
        message: previewItems.length > 0
          ? "Encontramos uma pre-visualizacao do arquivo. Agora a IA vai validar os produtos."
          : "Arquivo enviado para leitura. A IA vai identificar produtos, preços e imagens.",
        previewItems,
        visiblePreviewCount: Math.min(previewItems.length, 1),
      } : current);

      const formData = new FormData();
      formData.set("companyId", selectedCompanyId);
      formData.set("sourceKind", importSourceKind);
      formData.set("sourcePlatform", catalogImportSourcePlatform);
      formData.set("targetMode", catalogImportTargetMode);
      formData.set("defaultSalesDestination", catalogImportDefaultDestination);
      formData.set("title", catalogImportTitle);
      formData.set("text", catalogImportText);
      formData.set(
        "assignedAgentIds",
        JSON.stringify(selectedCatalogImportAgentScope?.agentId ? [selectedCatalogImportAgentScope.agentId] : []),
      );
      formData.set(
        "assignedWhatsappInstanceIds",
        JSON.stringify(selectedCatalogImportAgentScope ? [selectedCatalogImportAgentScope.id] : []),
      );

      for (const file of catalogImportFiles) {
        formData.append("files", file);
      }

      const response = await fetch("/api/dashboard/sales-catalog/imports", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null) as { importJob?: ClientSalesCatalogImportJob; error?: string } | null;

      if (!response.ok || !data?.importJob) {
        throw new Error(data?.error ?? "Não foi possível importar produtos.");
      }

      setCatalogImportJobs((current) => [data.importJob!, ...current.filter((job) => job.id !== data.importJob!.id)]);
      setCatalogImportMonitor((current) => current?.open ? {
        ...current,
        jobId: data.importJob!.id,
        status: data.importJob!.status,
        message: getCatalogImportMonitorMessage(data.importJob!),
        errorMessage: data.importJob!.errorMessage,
        visiblePreviewCount: data.importJob!.items.length > 0 ? current.previewItems.length : current.visiblePreviewCount,
      } : current);
      setCatalogImportText("");
      setCatalogImportFiles([]);
      setNotice({
        tone: data.importJob.status === "failed" ? "error" : "success",
        message: data.importJob.status === "failed"
          ? data.importJob.errorMessage ?? "Importação criada, mas a extracao falhou."
          : data.importJob.items.length > 0
            ? `Importação pronta para revisar: ${data.importJob.items.length} item(ns) encontrados.`
            : "Importação enfileirada. O cron vai extrair os produtos em instantes.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao importar produtos.";
      setCatalogImportMonitor((current) => current?.open ? {
        ...current,
        status: "failed",
        message,
        errorMessage: message,
      } : current);
      setNotice({ tone: "error", message });
    } finally {
      setCreatingCatalogImport(false);
    }
  }

  function openCatalogImportMonitor(job: ClientSalesCatalogImportJob) {
    setCatalogImportMonitor({
      open: true,
      jobId: job.id,
      title: job.title ?? formatImportPlatform(job.sourcePlatform),
      sourcePlatform: job.sourcePlatform,
      sourceKind: job.sourceKind,
      status: job.status,
      message: getCatalogImportMonitorMessage(job),
      previewItems: job.items.map(mapImportItemToPreviewItem),
      visiblePreviewCount: job.items.length,
      errorMessage: job.errorMessage,
      startedAt: Date.now(),
    });

    if (job.status === "uploaded" || job.status === "extracting") {
      void refreshCatalogImports();
    }
  }

  function closeCatalogImportMonitor() {
    setCatalogImportMonitor((current) => current ? { ...current, open: false } : current);
  }

  function reviewCatalogImport(job: ClientSalesCatalogImportJob) {
    closeCatalogImportMonitor();
    setActiveTab("products");
    setProductsSub(job.sourcePlatform === "whatsapp_catalog" ? "whatsapp" : "importar");
    window.requestAnimationFrame(() => {
      const target = Array.from(document.querySelectorAll<HTMLElement>("[data-import-review-job]"))
        .find(element => element.dataset.importReviewJob === job.id && element.getClientRects().length > 0);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      target?.focus({ preventScroll: true });
    });
  }

  async function saveCatalogImportReview(job: ClientSalesCatalogImportJob) {
    if (!selectedCompanyId || savingCatalogImportId) return;

    const patches = getCatalogImportPatchesForJob(job);
    if (patches.length === 0) {
      updateCatalogImportJobNotice(job.id, {
        tone: "warning",
        message: "A revisão já está salva. Edite algum campo ou clique em Publicar para liberar os produtos prontos.",
      });
      setNotice(null);
      return;
    }

    setSavingCatalogImportId(job.id);
    setNotice(null);
    updateCatalogImportJobNotice(job.id, null);

    try {
      const response = await fetch(`/api/dashboard/sales-catalog/imports/${encodeURIComponent(job.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: selectedCompanyId,
          patches,
        }),
      });
      const data = await response.json().catch(() => null) as { importJob?: ClientSalesCatalogImportJob; error?: string } | null;

      if (!response.ok || !data?.importJob) {
        throw new Error(data?.error ?? "Não foi possível salvar a revisão.");
      }

      setCatalogImportJobs((current) => current.map((entry) => (entry.id === data.importJob!.id ? data.importJob! : entry)));
      clearCatalogImportPatches(patches);
      updateCatalogImportJobNotice(job.id, { tone: "success", message: "Alteracoes da revisão salvas." });
      setNotice({ tone: "success", message: "Revisão salva." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao salvar revisão.";
      updateCatalogImportJobNotice(job.id, { tone: "error", message });
      setNotice({ tone: "error", message });
    } finally {
      setSavingCatalogImportId(null);
    }
  }

  async function publishCatalogImport(job: ClientSalesCatalogImportJob) {
    if (!selectedCompanyId || publishingCatalogImportId) return;

    setPublishingCatalogImportId(job.id);
    setNotice(null);

    try {
      const patches = getCatalogImportPatchesForJob(job);
      // A gallery can require several downloads; publish one product per request
      // so a large catalog does not hold a single HTTP request for every photo.
      const pendingIds = job.items.filter(item => item.status !== "published" && item.status !== "discarded").map(item => item.id);
      const batches = job.items.some(item => (item.imageUrls?.length ?? 0) > 1)
        ? pendingIds.map(id => [id]) : [pendingIds];
      let data: { importJob: ClientSalesCatalogImportJob; items?: ClientSalesCatalogItem[] } | null = null;
      for (const [index, itemIds] of batches.entries()) {
        const batchPatches = patches.filter(patch => itemIds.includes(patch.id));
        const response = await fetch(`/api/dashboard/sales-catalog/imports/${encodeURIComponent(job.id)}/publish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ companyId: selectedCompanyId, patches: batchPatches, itemIds }),
        });
        const result = await response.json().catch(() => null) as {
          importJob?: ClientSalesCatalogImportJob; items?: ClientSalesCatalogItem[]; error?: string;
        } | null;
        if (!response.ok || !result?.importJob) {
          throw new Error(result?.error ?? "Não foi possível publicar a importação.");
        }
        data = { importJob: result.importJob, items: result.items };
        const updatedJob = result.importJob;
        setCatalogImportJobs(current => current.map(entry => entry.id === updatedJob.id ? updatedJob : entry));
        clearCatalogImportPatches(batchPatches);
        if (batches.length > 1) {
          updateCatalogImportJobNotice(job.id, { tone: "warning", message: `Processando produtos e fotos: ${index + 1} de ${batches.length}.` });
        }
      }
      if (!data) throw new Error("Nenhum item disponível para publicar.");

      setCatalogImportJobs((current) => current.map((entry) => (entry.id === data.importJob!.id ? data.importJob! : entry)));
      if (data.items?.length) {
        setItems((current) => {
          const nextIds = new Set(data.items!.map((item) => item.id));
          return [...data.items!, ...current.filter((item) => !nextIds.has(item.id))];
        });
        publishSalesCatalogUpdated({
          companyId: selectedCompanyId,
          itemIds: data.items.map((item) => item.id),
        });
      }
      clearCatalogImportPatches(patches);
      updateCatalogImportJobNotice(job.id, {
        tone: data.importJob.errorMessage ? "warning" : "success",
        message: data.importJob.errorMessage ?? "Importação publicada no catálogo.",
      });
      setNotice({
        tone: data.importJob.errorMessage ? "warning" : "success",
        message: data.importJob.errorMessage ?? `Importação publicada: ${data.importJob.items.filter((item) => item.status === "published").length} item(ns).`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao publicar importação.";
      updateCatalogImportJobNotice(job.id, { tone: "error", message });
      setNotice({ tone: "error", message });
    } finally {
      setPublishingCatalogImportId(null);
    }
  }

  async function cancelCatalogImport(job: ClientSalesCatalogImportJob) {
    if (!selectedCompanyId || cancelingCatalogImportId || !canCancelCatalogImportJob(job)) return;

    const confirmed = window.confirm("Cancelar esta importação? Os itens revisados serao ignorados e nada sera publicado.");
    if (!confirmed) return;

    setCancelingCatalogImportId(job.id);
    setNotice(null);

    try {
      const response = await fetch(`/api/dashboard/sales-catalog/imports/${encodeURIComponent(job.id)}?companyId=${encodeURIComponent(selectedCompanyId)}`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null) as { importJob?: ClientSalesCatalogImportJob; error?: string } | null;

      if (!response.ok || !data?.importJob) {
        throw new Error(data?.error ?? "Não foi possível cancelar a importação.");
      }

      setCatalogImportJobs((current) => current.map((entry) => (entry.id === data.importJob!.id ? data.importJob! : entry)));
      clearCatalogImportPatches(data.importJob.items.map((item) => ({ id: item.id })));
      setCatalogImportMonitor((current) => current?.jobId === data.importJob!.id ? {
        ...current,
        status: data.importJob!.status,
        message: getCatalogImportMonitorMessage(data.importJob!),
        errorMessage: data.importJob!.errorMessage,
        visiblePreviewCount: data.importJob!.items.length,
      } : current);
      updateCatalogImportJobNotice(job.id, { tone: "success", message: "Importação cancelada. Nenhum produto será publicado." });
      setNotice({ tone: "success", message: "Importação cancelada. Nenhum produto será publicado." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao cancelar importação.";
      updateCatalogImportJobNotice(job.id, { tone: "error", message });
      setNotice({ tone: "error", message });
    } finally {
      setCancelingCatalogImportId(null);
    }
  }

  async function deleteCatalogImport(job: ClientSalesCatalogImportJob) {
    if (!selectedCompanyId || deletingCatalogImportId || isCatalogImportJobActive(job)) return;

    const confirmed = window.confirm("Excluir esta importação da lista? Produtos já publicados não serao apagados.");
    if (!confirmed) return;

    setDeletingCatalogImportId(job.id);
    setNotice(null);

    try {
      const response = await fetch(`/api/dashboard/sales-catalog/imports/${encodeURIComponent(job.id)}?companyId=${encodeURIComponent(selectedCompanyId)}&mode=remove`, {
        method: "DELETE",
      });
      const data = await response.json().catch(() => null) as {
        deletedJobId?: string;
        error?: string;
        storageReleaseError?: string | null;
      } | null;

      if (!response.ok || !data?.deletedJobId) {
        throw new Error(data?.error ?? "Não foi possível excluir a importação.");
      }

      setCatalogImportJobs((current) => current.filter((entry) => entry.id !== data.deletedJobId));
      clearCatalogImportPatches(job.items.map((item) => ({ id: item.id })));
      updateCatalogImportJobNotice(job.id, null);
      setCatalogImportMonitor((current) => current?.jobId === data.deletedJobId ? null : current);

      const message = data.storageReleaseError
        ? "Importação excluída, mas o contador de armazenamento precisa ser conferido."
        : "Importação excluída da lista.";
      setNotice({ tone: data.storageReleaseError ? "warning" : "success", message });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao excluir importação.";
      updateCatalogImportJobNotice(job.id, { tone: "error", message });
      setNotice({ tone: "error", message });
    } finally {
      setDeletingCatalogImportId(null);
    }
  }

  function getCatalogImportPatchesForJob(job: ClientSalesCatalogImportJob) {
    return job.items
      .map((item) => catalogImportPatches[item.id])
      .filter((patch): patch is SalesCatalogImportItemPatch => Boolean(patch));
  }

  function clearCatalogImportPatches(patches: SalesCatalogImportItemPatch[]) {
    if (patches.length === 0) return;

    const ids = new Set(patches.map((patch) => patch.id));
    setCatalogImportPatches((current) => Object.fromEntries(
      Object.entries(current).filter(([itemId]) => !ids.has(itemId)),
    ));
  }

  function updateCatalogImportJobNotice(jobId: string, nextNotice: Notice | null) {
    setCatalogImportJobNotices((current) => {
      if (nextNotice) {
        return { ...current, [jobId]: nextNotice };
      }

      if (!(jobId in current)) return current;
      const next = { ...current };
      delete next[jobId];
      return next;
    });
  }

  async function importWhatsappCatalog() {
    if (!selectedCompanyId || !selectedCatalogImportInstance || importing) return;

    if (configuredCategoryOptions.length === 0) {
      setNotice({ tone: "warning", message: "Cadastre e salve categorias antes de trazer produtos do catálogo WhatsApp." });
      return;
    }

    setImporting(true);
    setNotice(null);
    setCatalogImportMonitor({
      open: true,
      jobId: null,
      title: `Catálogo WhatsApp - ${selectedCatalogImportInstance.label}`,
      sourcePlatform: "whatsapp_catalog",
      sourceKind: "mixed",
      status: "preparing",
      message: "Preparando a sincronização com o catálogo WhatsApp do agente.",
      previewItems: [],
      visiblePreviewCount: 0,
      errorMessage: null,
      startedAt: Date.now(),
    });

    try {
      setCatalogImportMonitor((current) => current?.open ? {
        ...current,
        status: "uploading",
        message: "Enfileirando a busca no provedor WhatsApp.",
      } : current);

      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import_whatsapp_catalog",
          companyId: selectedCompanyId,
          whatsappInstanceId: selectedCatalogImportInstance.id,
        }),
      });
      const data = await response.json().catch(() => null) as {
        importJob?: ClientSalesCatalogImportJob;
        imported?: number;
        skipped?: number;
        hasMore?: boolean;
        queued?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !data?.importJob) {
        throw new Error(data?.error ?? "Não foi possível importar o catálogo WhatsApp.");
      }

      setCatalogImportJobs((current) => [data.importJob!, ...current.filter((job) => job.id !== data.importJob!.id)]);
      openCatalogImportMonitor(data.importJob);

      setNotice({
        tone: "success",
        message: data.queued
          ? "Busca do catálogo WhatsApp enfileirada. A previa vai aparecer aqui assim que a Inngest terminar a sincronização."
          : `Previa do WhatsApp criada: ${data.imported ?? data.importJob.items.length} produto(s) para revisar${data.skipped ? `, ${data.skipped} ignorado(s)` : ""}${data.hasMore ? ". Ainda ha mais páginas no provedor." : "."}`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro ao importar catálogo WhatsApp.";
      setCatalogImportMonitor((current) => current?.open ? {
        ...current,
        status: "failed",
        message,
        errorMessage: message,
      } : current);
      setNotice({ tone: "error", message });
    } finally {
      setImporting(false);
    }
  }

  async function exportWhatsappCatalog() {
    if (!selectedCompanyId || !selectedCatalogExportInstance || selectedCatalogExportItems.length === 0 || exportingWhatsappCatalog) return;

    setExportingWhatsappCatalog(true);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "export_whatsapp_catalog",
          companyId: selectedCompanyId,
          whatsappInstanceId: selectedCatalogExportInstance.id,
          itemIds: selectedCatalogExportItems.map((item) => item.id),
        }),
      });
      const data = await response.json().catch(() => null) as {
        items?: ClientSalesCatalogItem[];
        exported?: number;
        providerSupported?: boolean;
        failures?: Array<{ itemId: string; title: string; reason: string }>;
        collectionError?: string | null;
        error?: string;
      } | null;

      if (!response.ok || !data?.items) {
        throw new Error(data?.error ?? "Não foi possível exportar o catálogo para o WhatsApp.");
      }

      setItems((current) => {
        const updatedIds = new Set(data.items!.map((item) => item.id));
        return current.map((item) => updatedIds.has(item.id) ? data.items!.find((updated) => updated.id === item.id) ?? item : item);
      });
      setSelectedCatalogExportItemIds([]);

      const failures = data.failures ?? [];
      const parts = [`${data.exported ?? 0} produto(s) enviado(s) ao catálogo do WhatsApp de ${selectedCatalogExportInstance.label}.`];
      if (failures.length) parts.push(`Não enviados: ${failures.slice(0, 5).map((failure) => `${failure.title} (${failure.reason})`).join("; ")}${failures.length > 5 ? ` e mais ${failures.length - 5}` : ""}.`);
      if (data.collectionError) parts.push(`Os produtos foram enviados, mas as coleções (categorias) não foram atualizadas: ${data.collectionError}`);
      setNotice({ tone: failures.length || data.collectionError ? "warning" : "success", message: parts.join(" ") });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao exportar catálogo WhatsApp." });
    } finally {
      setExportingWhatsappCatalog(false);
    }
  }

  function toggleWhatsappExportItem(itemId: string) {
    setSelectedCatalogExportItemIds((current) => (
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId]
    ));
  }

  async function setWhatsappVisibility(item: ClientSalesCatalogItem, visible: boolean) {
    if (!item.whatsappCatalogId || visibilityId) return;

    setVisibilityId(item.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_whatsapp_visibility",
          companyId: item.companyId,
          itemId: item.id,
          visible,
        }),
      });
      const data = await response.json().catch(() => null) as { item?: ClientSalesCatalogItem; error?: string } | null;

      if (!response.ok || !data?.item) {
        throw new Error(data?.error ?? "Não foi possível sincronizar o produto no WhatsApp.");
      }

      setItems((current) => current.map((entry) => (entry.id === data.item!.id ? data.item! : entry)));
      publishSalesCatalogUpdated({ companyId: data.item.companyId, itemIds: [data.item.id] });
      setNotice({ tone: "success", message: visible ? "Produto exibido no catálogo WhatsApp." : "Produto ocultado no catálogo WhatsApp." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao sincronizar produto." });
    } finally {
      setVisibilityId(null);
    }
  }

  async function removeFromWhatsapp(item: ClientSalesCatalogItem) {
    if (!item.whatsappCatalogId || visibilityId) return;
    if (confirmWhatsappRemoveId !== item.id) {
      setConfirmWhatsappRemoveId(item.id);
      return;
    }
    setConfirmWhatsappRemoveId(null);
    setVisibilityId(item.id);
    setNotice(null);
    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_whatsapp_catalog_product", companyId: item.companyId, itemId: item.id }),
      });
      const data = await response.json().catch(() => null) as { item?: ClientSalesCatalogItem; error?: string } | null;
      if (!response.ok || !data?.item) throw new Error(data?.error ?? "Não foi possível remover do WhatsApp.");
      setItems((current) => current.map((entry) => (entry.id === data.item!.id ? data.item! : entry)));
      publishSalesCatalogUpdated({ companyId: data.item.companyId, itemIds: [data.item.id] });
      setNotice({ tone: "success", message: "Produto removido do catálogo do WhatsApp. Ele continua no seu catálogo da ConnectyHub." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao remover do WhatsApp." });
    } finally {
      setVisibilityId(null);
    }
  }

  async function deleteItem(item: ClientSalesCatalogItem) {
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }

    setDeletingId(item.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/sales-catalog", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: item.companyId, itemId: item.id }),
      });
      const data = await response.json().catch(() => null) as { deletedItemId?: string; error?: string } | null;

      if (!response.ok || data?.deletedItemId !== item.id) {
        throw new Error(data?.error ?? "Não foi possível excluir o item.");
      }

      setItems((current) => current.filter((entry) => entry.id !== item.id));
      publishSalesCatalogItemDeleted({ companyId: item.companyId, itemId: item.id });
      setConfirmDeleteId(null);
      setNotice({ tone: "success", message: "Item removido do catálogo." });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao excluir item." });
    } finally {
      setDeletingId(null);
    }
  }

  async function copyTag(item: ClientSalesCatalogItem) {
    const tag = item.salesDestination === "external_site" && item.externalLinkButtonTag ? item.externalLinkButtonTag : item.tag;
    try {
      await navigator.clipboard.writeText(tag);
      setNotice({ tone: "success", message: `Tag copiada: ${tag}` });
    } catch {
      setNotice({ tone: "warning", message: tag });
    }
  }

  function editItem(item: ClientSalesCatalogItem) {
    if (item.companyId && item.companyId !== selectedCompanyId) {
      changeCompany(item.companyId);
    }

    setEditingItemId(item.id);
    setActiveTab("products");
    setTitle(item.title);
    setCategory(item.category ?? "");
    setHighlightLabel(item.highlightLabel ?? "");
    setStoreFeatured(item.storeFeatured);
    setStoreFeaturedRank(item.storeFeaturedRank !== null ? String(item.storeFeaturedRank) : "");
    setPrice(item.price ?? "");
    actionEdited.current = true;
    setSalesDestination(item.salesDestination);
    setProductUrl(item.productUrl ?? "");
    setReturnAfterDays(item.returnAfterDays == null ? "" : String(item.returnAfterDays));
    setReturnRepeat(item.returnRepeat === true);
    setExternalButtonLabel(item.externalLinkButtonLabel ?? item.title);
    setDescription(item.description);
    setPageFullDescription(item.pageContent.fullDescription ?? "");
    setPageUsage(item.pageContent.usage ?? "");
    setPageShippingInfo(item.pageContent.shippingInfo ?? "");
    setPageFaq(item.pageContent.faq ?? "");
    setPageImportantNotice(item.pageContent.importantNotice ?? "");
    setPageQuickDetails(item.pageContent.quickDetails.map((detail) => ({
      id: detail.id,
      label: detail.label,
      value: detail.value,
    })));
    setSalePrice(item.offer.salePrice ?? "");
    setBillingCycle(item.billingCycle);
    setBillingInterval(item.billingInterval);
    setSaleStartsAt(item.offer.saleStartsAt ?? "");
    setSaleEndsAt(item.offer.saleEndsAt ?? "");
    setCouponCode(item.offer.couponCode ?? "");
    setCouponDescription(item.offer.couponDescription ?? "");
    setCallToAction(item.offer.callToAction ?? "");
    setOfferNotes(item.offer.notes ?? "");
    setStatus(item.status === "archived" ? "draft" : item.status);
    setSelectedAttributes(Object.fromEntries(item.attributes.map((attribute) => [attribute.id, attribute.values])));
    setInventoryStatus(item.inventory.status);
    setStockQuantity(item.inventory.quantity !== null ? String(item.inventory.quantity) : "");
    setLowStockThreshold(item.inventory.lowStockThreshold !== null ? String(item.inventory.lowStockThreshold) : "");
    setAllowBackorder(item.inventory.allowBackorder);
    setInventoryNotes(item.inventory.notes ?? "");
    setSkuDrafts(item.skus.map(buildSkuDraftFromSku));
    setFoodComposition(item.foodComposition ?? defaultFoodComposition());
    setFulfillmentMode(item.fulfillment.mode);
    setAgendaResourceId(item.fulfillment.agendaResourceId ?? "");
    setSchedulingRequired(item.fulfillment.schedulingRequired);
    setServiceDuration(item.fulfillment.serviceDuration ?? "");
    setDeliveryInstructions(item.fulfillment.deliveryInstructions ?? "");
    setAccessInstructions(item.fulfillment.accessInstructions ?? "");
    setWeightGrams(item.shipping.weightGrams !== null ? String(item.shipping.weightGrams) : "");
    setLengthCm(item.shipping.dimensions.lengthCm !== null ? String(item.shipping.dimensions.lengthCm) : "");
    setWidthCm(item.shipping.dimensions.widthCm !== null ? String(item.shipping.dimensions.widthCm) : "");
    setHeightCm(item.shipping.dimensions.heightCm !== null ? String(item.shipping.dimensions.heightCm) : "");
    setShippingProfile(item.shipping.profile);
    setShippingNotes(item.shipping.notes ?? "");
    setEditingMedia(item.media);
    setFiles([]);
    setConfirmDeleteId(null);
    setProductFormTab("essential");
    setNotice({ tone: "warning", message: `Editando item: ${item.title}` });
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    setFiles(Array.from(event.target.files ?? []).slice(0, 8));
    event.target.value = "";
  }

  function moveEditingMediaToCover(mediaId: string) {
    setEditingMedia((current) => {
      const target = current.find((media) => media.id === mediaId);

      if (!target || target.kind !== "image") return current;

      return [target, ...current.filter((media) => media.id !== mediaId)];
    });
  }

  function resetForm() {
    setEditingItemId(null);
    setEditingMedia([]);
    setTitle("");
    setCategory("");
    setHighlightLabel("");
    setStoreFeatured(false);
    setStoreFeaturedRank("");
    setPrice("");
    actionEdited.current = false;
    setSalesDestination(suggestedDestination);
    setProductUrl("");
    setReturnAfterDays("");
    setReturnRepeat(false);
    setExternalButtonLabel("");
    setDescription("");
    setPageFullDescription("");
    setPageUsage("");
    setPageShippingInfo("");
    setPageFaq("");
    setPageImportantNotice("");
    setPageQuickDetails([]);
    setSalePrice("");
    setBillingCycle("one_time");
    setBillingInterval("month");
    setSaleStartsAt("");
    setSaleEndsAt("");
    setCouponCode("");
    setCouponDescription("");
    setCallToAction("");
    setOfferNotes("");
    setStatus("active");
    setSelectedAttributes({});
    setInventoryStatus("in_stock");
    setStockQuantity("");
    setLowStockThreshold("");
    setAllowBackorder(false);
    setInventoryNotes("");
    setSkuDrafts([]);
    setFoodComposition(defaultFoodComposition());
    setFulfillmentMode("physical");
    setAgendaResourceId("");
    setSchedulingRequired(false);
    setServiceDuration("");
    setDeliveryInstructions("");
    setAccessInstructions("");
    setWeightGrams("");
    setLengthCm("");
    setWidthCm("");
    setHeightCm("");
    setShippingProfile("default");
    setShippingNotes("");
    setFiles([]);
    setProductFormTab("essential");
  }

  function addPageQuickDetail() {
    setPageQuickDetails((current) => {
      if (current.length >= 8) return current;

      return [
        ...current,
        {
          id: `detail_${Date.now()}_${current.length + 1}`,
          label: "",
          value: "",
        },
      ];
    });
  }

  function updatePageQuickDetail(id: string, patch: Partial<Omit<ProductPageQuickDetailDraft, "id">>) {
    setPageQuickDetails((current) => current.map((detail) => (
      detail.id === id ? { ...detail, ...patch } : detail
    )));
  }

  function removePageQuickDetail(id: string) {
    setPageQuickDetails((current) => current.filter((detail) => detail.id !== id));
  }

  function resetOrderForm() {
    setOrderItemId("");
    setOrderSkuId("");
    setOrderQuantity("1");
    setOrderCustomerName("");
    setOrderCustomerPhone("");
    setOrderCustomerDocument("");
    setOrderCustomerEmail("");
    setOrderDestinationCep("");
    setOrderDestinationAddress("");
    setOrderShippingTotal("");
    setOrderTotal("");
    setOrderPaymentMethod("");
    setOrderShippingMethod("");
    setOrderInternalNotes("");
    setOrderStatus("pending_payment");
    setOrderPaymentStatus("pending");
    setOrderFulfillmentStatus("pending");
  }

  if (companies.length === 0) {
    return (
      <>
        <PageHeader
          eyebrow="Vendas"
          title="Catálogo e pedidos"
          description="Cadastre uma empresa antes de montar o catálogo."
        />
        <Panel title="Empresa obrigatória" eyebrow="catálogo">
          <Link
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600"
            href="/dashboard/empresa"
          >
            <Plus className="h-4 w-4" />
            Cadastrar empresa
          </Link>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Vendas"
        title="Catálogo e pedidos"
        description="Itens que o agente pode apresentar e enviar no WhatsApp."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <NeonBadge tone="cyan">{visibleItems.length} itens</NeonBadge>
          </div>
        }
      />

      {notice ? (
        <div
          className={cn(
            "mb-4 rounded-xl border px-4 py-3 text-sm",
            notice.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "",
            notice.tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-100" : "",
            notice.tone === "error" ? "border-red-200 bg-red-50 text-rose-100" : "",
          )}
        >
          {notice.message}
        </div>
      ) : null}

      <div className="mb-2 grid grid-cols-2 sm:grid-cols-5 gap-1.5 sm:gap-2">
        <StatTile icon={PackagePlus} label="Ativos" value={String(stats.active)} tone="green" />
        <StatTile icon={CheckCircle2} label="Prontos" value={String(stats.ready)} tone="cyan" />
        <StatTile icon={Upload} label="Arquivos" value={String(stats.media)} tone="amber" />
        <StatTile icon={CloudDownload} label="WhatsApp" value={String(stats.whatsapp)} tone="violet" />
        <StatTile icon={ClipboardList} label="Pedidos" value={String(stats.orderCount)} tone="rose" />
      </div>

      <div className="mb-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
        <CommerceTile label="Venda própria" value={String(stats.clientDirectOrders)} tone="green" />
        <CommerceTile label="Revenda CH" value={String(stats.connectyHubResaleOrders)} tone="cyan" />
        <CommerceTile label="Direta CH" value={String(stats.connectyHubDirectOrders)} tone="violet" />
        <CommerceTile label="Comissão" value={String(stats.commissionOrders)} tone="amber" />
      </div>

      <PanelTabs
        id="sales-catalog-tour-tabs"
        className="mb-4"
        label="Áreas do catálogo"
        value={activeTab === "whatsapp" ? "products" : activeTab}
        onChange={setActiveTab}
        items={[
          { id: "setup", label: "Configuração", icon: Settings2 },
          { id: "shipping", label: "Entrega e frete", icon: Truck },
          { id: "products", label: "Produtos", icon: PackagePlus },
          { id: "checkout", label: "Checkouts", icon: CreditCard },
          { id: "orders", label: "Pedidos WhatsApp", icon: ClipboardList },
          { id: "payments", label: "Pagamentos", icon: CreditCard },
        ]}
      />

      {activeTab === "setup" ? (
        <Panel id="sales-catalog-tour-setup" title="Configuração do catálogo" eyebrow={selectedCompany?.name ?? "empresa"} tone="cyan" compact>
          <PanelTabs
            variant="sub"
            className="mb-4"
            label="Partes da configuração"
            value={setupSub}
            onChange={setSetupSub}
            items={[
              { id: "geral", label: "Geral" },
              { id: "categorias", label: "Categorias" },
              { id: "variacoes", label: "Variações" },
              { id: "horario", label: "Horário de funcionamento" },
              { id: "regras", label: "Regras do pedido" },
            ]}
          />
          <div className="max-w-4xl space-y-3">
            <div className="space-y-3">
              <SubPane show={setupSub === "geral"}>
              <label className={companies.length > 1 ? "block" : "hidden"}>
                <FieldLabel>Empresa</FieldLabel>
                <select
                  value={selectedCompanyId}
                  onChange={(event) => changeCompany(event.target.value)}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <FieldLabel>Tipo de venda</FieldLabel>
                <select
                  value={settingsDraft.businessType}
                  onChange={(event) => applyBusinessTemplate(event.target.value as SalesCatalogBusinessType)}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  {salesCatalogBusinessTemplates.map((template) => (
                    <option key={template.value} value={template.value}>{template.label}</option>
                  ))}
                </select>
              </label>
              </SubPane>

              <SubPane id="sales-catalog-tour-categories" show={setupSub === "categorias"}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <FieldLabel>Categorias</FieldLabel>
                  <button
                    type="button"
                    onClick={() => addCategoryRow()}
                    className="inline-flex min-h-8 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nova
                  </button>
                </div>

                <div className="grid gap-2">
                  {categoryRows.map((categoryName, index) => {
                    const categoryIconId = resolveSalesCatalogCategoryIconId(
                      categoryName,
                      settingsDraft.storefront.categoryIcons[cleanCategoryIconKey(categoryName)],
                    );
                    const categorySelectedOnHome = storefrontHomeCategoryKeys.has(normalizeHomeCategoryKey(categoryName));
                    const homeCategoryOrder = storefrontHomeCategoryOrderByKey.get(normalizeHomeCategoryKey(categoryName));

                    return (
                      <div
                        key={index}
                        className={cn(
                          "rounded-xl border p-2",
                          categorySelectedOnHome ? "cursor-grab border-emerald-200 active:cursor-grabbing" : "",
                        )}
                        draggable={categorySelectedOnHome}
                        onDragOver={(event) => handleHomeCategoryDragOver(event, categorySelectedOnHome)}
                        onDragStart={(event) => handleHomeCategoryDragStart(event, categoryName)}
                        onDrop={(event) => handleHomeCategoryDrop(event, categoryName)}
                        style={{ borderColor: categorySelectedOnHome ? undefined : "var(--ch-border)" }}
                      >
                        <div className="grid grid-cols-[28px_36px_minmax(0,1fr)_40px] gap-2">
                          <span
                            className={cn(
                              "grid h-10 w-7 place-items-center rounded-xl border text-slate-500",
                              categorySelectedOnHome ? "border-emerald-200 text-emerald-800" : "border-transparent",
                            )}
                            title={categorySelectedOnHome ? "Arraste para ordenar na home" : "Marque Home para ordenar"}
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                          <span className="grid h-10 w-9 place-items-center rounded-xl border bg-white/5 text-emerald-800" style={{ borderColor: "var(--ch-border)" }}>
                            <SalesCatalogCategoryIconGlyph className="h-4 w-4" id={categoryIconId} />
                          </span>
                          <input
                            value={categoryName}
                            onChange={(event) => updateCategoryRow(index, event.target.value)}
                            className="h-10 min-w-0 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                            placeholder="Nome da categoria"
                            style={{ borderColor: "var(--ch-border)" }}
                          />
                          <button
                            type="button"
                            onClick={() => removeCategoryRow(index)}
                            className="grid h-10 w-10 place-items-center rounded-xl border text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-100"
                            style={{ borderColor: "var(--ch-border)" }}
                            title="Remover categoria"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="block text-sm tracking-[0.16em] text-slate-500">Figurinha da categoria</span>
                            <div className="flex items-center gap-1.5">
                              {categorySelectedOnHome && typeof homeCategoryOrder === "number" ? (
                                <>
                                  <span className="rounded-full border border-emerald-200 px-2 py-1 text-sm font-semibold text-emerald-800">
                                    Ordem {homeCategoryOrder + 1}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => moveHomeCategory(categoryName, -1)}
                                    disabled={homeCategoryOrder <= 0}
                                    className="grid h-7 w-7 place-items-center rounded-full border border-emerald-200 text-emerald-800 transition hover:bg-emerald-300/10 disabled:cursor-not-allowed disabled:opacity-35"
                                    title="Subir na home"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveHomeCategory(categoryName, 1)}
                                    disabled={homeCategoryOrder >= storefrontHomeCategoryOrder.length - 1}
                                    className="grid h-7 w-7 place-items-center rounded-full border border-emerald-200 text-emerald-800 transition hover:bg-emerald-300/10 disabled:cursor-not-allowed disabled:opacity-35"
                                    title="Descer na home"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              ) : null}
                              <label className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 px-2 py-1 text-sm font-semibold text-emerald-800">
                                <input
                                  checked={categorySelectedOnHome}
                                  className="h-3.5 w-3.5"
                                  onChange={(event) => toggleHomeCategory(categoryName, event.target.checked)}
                                  type="checkbox"
                                />
                                Home
                              </label>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openCategoryIconPicker(categoryName)}
                            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border bg-white/5 px-2.5 text-left text-sm outline-none transition hover:border-emerald-300/60 hover:bg-emerald-300/10 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                            style={{ borderColor: "var(--ch-border)" }}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-300/15 text-emerald-800">
                                <SalesCatalogCategoryIconGlyph className="h-4 w-4" id={categoryIconId} />
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-slate-200">{getCategoryIconOptionLabel(categoryIconId)}</span>
                                <span className="block truncate text-sm text-slate-500">Clique para escolher na grade</span>
                              </span>
                            </span>
                            <PencilLine className="h-3.5 w-3.5 shrink-0 text-emerald-800" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-sm leading-4 text-slate-500">
                  Marque Home para exibir a categoria como seção de produtos na loja. Arraste ou use as setas para definir qual aparece primeiro.
                </p>

              </SubPane>

              <SubPane show={setupSub === "geral"}>
              <div className="grid gap-2">
                <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                  <span className="flex items-center gap-1.5 text-slate-600">
                    Estoque por variação
                    <HelpHint title="Estoque por variação">Ative quando cada tamanho, cor ou SKU precisa ter quantidade própria.</HelpHint>
                  </span>
                  <input
                    checked={settingsDraft.trackInventory}
                    type="checkbox"
                    onChange={(event) => setSettingsDraft((current) => ({ ...current, trackInventory: event.target.checked }))}
                  />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                  <span className="flex items-center gap-1.5 text-slate-600">
                    Fotos por variação
                    <HelpHint title="Fotos por variação">Ative quando cada cor, modelo ou variação deve ter mídias diferentes.</HelpHint>
                  </span>
                  <input
                    checked={settingsDraft.variationMedia}
                    type="checkbox"
                    onChange={(event) => setSettingsDraft((current) => ({ ...current, variationMedia: event.target.checked }))}
                  />
                </label>
              </div>
              </SubPane>
            </div>

            <SubPane id="sales-catalog-tour-attributes" show={setupSub === "variacoes"}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel>Variações</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={addAttribute}
                    className="inline-flex min-h-8 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Manual
                  </button>
                </div>
              </div>

              <div className="grid gap-3 lg:grid-cols-2">
                {settingsDraft.attributes.map((attribute) => (
                  <div key={attribute.id} className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                    <div className="flex items-start gap-2">
                      <input
                        value={attribute.name}
                        onChange={(event) => updateAttribute(attribute.id, { name: event.target.value.slice(0, 50) })}
                        className="h-10 min-w-0 flex-1 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="Nome da variação"
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                      <button
                        type="button"
                        onClick={() => removeAttribute(attribute.id)}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-100"
                        style={{ borderColor: "var(--ch-border)" }}
                        title="Remover variação"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      value={attribute.values.join("\n")}
                      onChange={(event) => updateAttribute(attribute.id, { values: parseLines(event.target.value).slice(0, 40) })}
                      className="mt-2 min-h-24 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="Uma opção por linha"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                    <label className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                      <input
                        checked={attribute.required}
                        type="checkbox"
                        onChange={(event) => updateAttribute(attribute.id, { required: event.target.checked })}
                      />
                      Obrigatoria no atendimento
                    </label>
                  </div>
                ))}
              </div>

            </SubPane>

            <SubPane show={setupSub === "horario"}>
                <OperationHoursEditor value={settingsDraft.orderPolicy.operations} onChange={operations => updateOrderPolicy({ operations })} />
            </SubPane>

            <SubPane show={setupSub === "regras"}>
                <div className="grid gap-3 lg:grid-cols-2">
                  <label className="block">
                    <FieldLabel>Pedido mínimo</FieldLabel>
                    <input
                      value={settingsDraft.orderPolicy.minimumOrderValue ?? ""}
                      onChange={(event) => updateOrderPolicy({ minimumOrderValue: event.target.value.slice(0, 40) })}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="Opcional"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Reserva</FieldLabel>
                    <select
                      value={settingsDraft.orderPolicy.reservationPolicy}
                      onChange={(event) => updateOrderPolicy({ reservationPolicy: event.target.value as SalesCatalogReservationPolicy })}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      style={{ borderColor: "var(--ch-border)" }}
                    >
                      <option value="after_payment">Após pagamento</option>
                      <option value="before_payment">Antes do pagamento</option>
                      <option value="manual_approval">Aprovacao humana</option>
                    </select>
                  </label>
                  <label className="block">
                    <FieldLabel>Carrinho parado</FieldLabel>
                    <input
                      value={settingsDraft.orderPolicy.abandonedCartMinutes ?? ""}
                      onChange={(event) => updateOrderPolicy({ abandonedCartMinutes: parseOptionalNumber(event.target.value) })}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="numeric"
                      placeholder="Minutos"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Pos-venda</FieldLabel>
                    <input
                      value={settingsDraft.orderPolicy.followUpDays ?? ""}
                      onChange={(event) => updateOrderPolicy({ followUpDays: parseOptionalNumber(event.target.value) })}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="numeric"
                      placeholder="Dias"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                    <span className="flex items-center gap-1.5 text-slate-600">
                      Fechar sem pagamento
                      <HelpHint title="Fechar sem pagamento">Permite registrar o pedido antes do pagamento, quando a operacao confirmar depois.</HelpHint>
                    </span>
                    <input
                      checked={settingsDraft.orderPolicy.allowOrderWithoutPayment}
                      type="checkbox"
                      onChange={(event) => updateOrderPolicy({ allowOrderWithoutPayment: event.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                    <span className="flex items-center gap-1.5 text-slate-600">
                      Confirmacao humana
                      <HelpHint title="Confirmacao humana">Exige revisão de uma pessoa antes do pedido avancar.</HelpHint>
                    </span>
                    <input
                      checked={settingsDraft.orderPolicy.requireHumanConfirmation}
                      type="checkbox"
                      onChange={(event) => updateOrderPolicy({ requireHumanConfirmation: event.target.checked })}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                    <span className="flex items-center gap-1.5 text-slate-600">
                      Pedir CEP antes do frete
                      <HelpHint title="Pedir CEP antes do frete">Orienta o agente a coletar o CEP antes de prometer prazo ou valor de entrega.</HelpHint>
                    </span>
                    <input
                      checked={settingsDraft.orderPolicy.askCepBeforeQuote}
                      type="checkbox"
                      onChange={(event) => updateOrderPolicy({ askCepBeforeQuote: event.target.checked })}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Retencao</FieldLabel>
                    <input
                      value={settingsDraft.leadDataPolicy.retentionDays ?? ""}
                      onChange={(event) => updateLeadDataPolicy({ retentionDays: parseOptionalNumber(event.target.value) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="numeric"
                      placeholder="Dias"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {salesCatalogLeadDataFields.map((field) => {
                    const checked = settingsDraft.leadDataPolicy.requiredFields.includes(field.value);
                    return (
                      <button
                        key={field.value}
                        type="button"
                        onClick={() => toggleLeadDataField(field.value)}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-1.5 rounded-xl border px-2.5 text-sm transition",
                          checked ? "border-slate-200 bg-cyan-300/15 text-slate-700" : "text-slate-500 hover:bg-cyan-400/10 hover:text-cyan-100",
                        )}
                        style={{ borderColor: checked ? undefined : "var(--ch-border)" }}
                      >
                        {checked ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                        {field.label}
                      </button>
                    );
                  })}
                </div>
                <label className="mt-3 block">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    <FieldLabel>Consentimento</FieldLabel>
                  </div>
                  <input
                    value={settingsDraft.leadDataPolicy.consentMessage ?? ""}
                    onChange={(event) => updateLeadDataPolicy({ consentMessage: event.target.value.slice(0, 240) })}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Mensagem curta para uso dos dados do pedido"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
            </SubPane>



              <button
                type="button"
                disabled={!selectedCompanyId || savingSettings}
                onClick={saveSettings}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Salvar e continuar
              </button>
          </div>
        </Panel>
      ) : activeTab === "shipping" ? (
        <Panel id="sales-catalog-tour-shipping" title="Entrega e frete" eyebrow={selectedCompany?.name ?? "empresa"} tone="green" compact>
          <PanelTabs
            variant="sub"
            className="mb-4"
            label="Partes da entrega"
            value={effectiveShippingSub}
            onChange={setShippingSub}
            items={[
              { id: "entrega", label: "Taxa de entrega e localização" },
              { id: "faixas", label: "Serviços e faixas", hidden: !shippingFaixasAvailable },
              { id: "cep", label: "Cálculo por CEP", hidden: !shippingDraft.shippingEnabled },
            ]}
          />
          <div className="grid gap-4 xl:grid-cols-[minmax(260px,0.34fr)_minmax(0,1fr)]">
            <div className={effectiveShippingSub === "entrega" ? "space-y-3" : "hidden"}>
              <label className={companies.length > 1 ? "block" : "hidden"}>
                <FieldLabel>Empresa</FieldLabel>
                <select
                  value={selectedCompanyId}
                  onChange={(event) => changeCompany(event.target.value)}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
              </label>

              <p className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm leading-5 text-blue-900">
                É a mesma entrega da página <a href="/dashboard/loja" className="font-semibold underline-offset-2 hover:underline">Loja</a>: o que você salvar aqui aparece lá, e o que salvar lá aparece aqui. Vale só para {selectedCompany?.name ?? "esta empresa"}.
              </p>

              <div className="rounded-xl border p-3 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                <p className="flex items-center gap-1.5 font-semibold text-slate-200">
                  Onde você entrega?
                  <HelpHint title="Onde você entrega">Brasil usa frete por estado e CEP. Região usa taxa de entrega por bairro, raio ou mapa. O agente fala &quot;frete&quot; ou &quot;taxa de entrega&quot; conforme a escolha.</HelpHint>
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {([
                    ["brasil", "Para todo o Brasil", "Frete por estado e CEP"],
                    ["regiao", "Na minha região", "Taxa de entrega por bairro ou raio"],
                    ["ambos", "Os dois", "Região com taxa e o resto do Brasil com frete"],
                    ["nenhum", "Não entrego", "Só retirada, serviço ou produto digital"],
                  ] as const).map(([mode, label, hint]) => {
                    const current = shippingDraft.shippingEnabled && shippingDraft.localDeliveryEnabled ? "ambos"
                      : shippingDraft.shippingEnabled ? "brasil" : shippingDraft.localDeliveryEnabled ? "regiao" : "nenhum";
                    const recommended = !selectedShippingSettings?.configured && catalogActivity.delivery === mode;
                    return (
                      <label key={mode} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 ${current === mode ? "border-cyan-300 bg-cyan-300/10" : ""}`} style={current === mode ? undefined : { borderColor: "var(--ch-border)" }}>
                        <input
                          type="radio"
                          name="delivery-mode"
                          checked={current === mode}
                          onChange={() => {
                            const shipping = mode === "brasil" || mode === "ambos";
                            const local = mode === "regiao" || mode === "ambos";
                            setShippingDraft((draft) => ({ ...draft, shippingEnabled: shipping }));
                            if (!shipping) setQuoteResult(null);
                            if (local !== shippingDraft.localDeliveryEnabled) setLocalDeliveryEnabled(local);
                          }}
                        />
                        <span>
                          <span className="block font-semibold text-slate-200">{label}{recommended ? <span className="ml-1.5 rounded bg-emerald-400/15 px-1.5 py-0.5 text-xs font-semibold text-emerald-600">Sugestão</span> : null}</span>
                          <span className="block text-slate-500">{hint}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {catalogActivity.label && catalogActivity.delivery === "nenhum" ? (
                  <p className="mt-2 text-slate-500">Para {catalogActivity.label.toLocaleLowerCase("pt-BR")} normalmente não há entrega de produto. Deixe &quot;Não entrego&quot; e o agente não fala de frete.</p>
                ) : null}
              </div>

              {shippingDraft.shippingEnabled ? (
                <>
                  <label className="block">
                    <FieldLabel>CEP de origem opc.</FieldLabel>
                    <input
                      value={shippingDraft.originCep}
                      onChange={(event) => setShippingDraft((current) => ({ ...current, originCep: cepInput(event.target.value) }))}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="numeric"
                      placeholder="opcional"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                    <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                      <p className="text-sm text-slate-500">Estados ativos</p>
                      <p className="mt-2 text-[24px] font-semibold text-slate-700">{shippingDraft.rules.filter((rule) => rule.active).length}</p>
                    </div>
                    <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                      <p className="text-sm text-slate-500">Status</p>
                      <p className="mt-2 text-sm font-semibold text-slate-200">{selectedShippingSettings?.configured ? "Configurado" : "Pendente"}</p>
                    </div>
                  </div>

                  <label className="block">
                    <FieldLabel>Separação</FieldLabel>
                    <input
                      value={shippingDraft.defaultHandlingDays}
                      onChange={(event) => setShippingDraft((current) => ({ ...current, defaultHandlingDays: digitsOnly(event.target.value, 2) }))}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="numeric"
                      placeholder="Dias internos"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>

                  <div className="rounded-xl border border-slate-200 bg-cyan-300/10 p-3 text-sm leading-5 text-cyan-950 dark:text-cyan-100">
                    CEP inicial e final são opcionais. Vazios, a entrega vale para todo o estado.
                  </div>
                </>
              ) : !shippingDraft.localDeliveryEnabled ? (
                <div className="rounded-xl border border-dashed p-4" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                  <p className="text-sm font-semibold text-slate-200">Sem entrega</p>
                  <p className="mt-1 text-sm leading-5 text-slate-500">O agente não pede CEP nem cobra frete ou taxa de entrega.{shippingDraft.localPickup ? " O cliente retira no local." : ""}</p>
                </div>
              ) : null}

              {shippingDraft.localDeliveryEnabled ? (
                <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                  <p className="text-sm text-slate-500">Zonas locais</p>
                  <p className="mt-2 text-[24px] font-semibold text-emerald-800">{shippingDraft.localDeliveryZones.filter((zone) => zone.active).length}</p>
                  <p className="mt-1 text-sm leading-5 text-slate-500">O agente confere bairro, endereço ou localização antes de confirmar a entrega local.</p>
                </div>
              ) : null}

              <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                <span className="flex items-center gap-1.5 text-slate-600">
                  Retirada local
                  <HelpHint title="Retirada local">Ative quando o cliente puder retirar o pedido no endereço combinado.</HelpHint>
                </span>
                <input
                  checked={shippingDraft.localPickup}
                  type="checkbox"
                  onChange={(event) => setShippingDraft((current) => ({ ...current, localPickup: event.target.checked }))}
                />
              </label>

            </div>

            <div className={effectiveShippingSub === "entrega" ? "grid content-start gap-3" : "hidden"}>
              <CompanyLocationPolicyEditor
                googleMapsConfig={googleMapsConfig}
                loadingGoogleMapsConfig={loadingGoogleMapsConfig}
                locations={companyLocationDrafts}
                onAdd={addCompanyLocationDraft}
                onChange={updateCompanyLocationDraft}
                onPrimary={markCompanyLocationPrimary}
                onRemove={removeCompanyLocationDraft}
              />

              {shippingDraft.localDeliveryEnabled ? (
                <LocalDeliveryZonesEditor
                  googleMapsConfig={googleMapsConfig}
                  loadingGoogleMapsConfig={loadingGoogleMapsConfig}
                  selectedZone={selectedLocalDeliveryZone}
                  zones={shippingDraft.localDeliveryZones}
                  authority={shippingDraft.localDeliveryAuthority}
                  onAuthorityChange={value => setShippingDraft(current => ({ ...current, localDeliveryAuthority: value }))}
                  onAddZone={addLocalDeliveryZone}
                  onChangeZoneShape={changeLocalDeliveryZoneShape}
                  onRemoveZone={removeLocalDeliveryZone}
                  onSelectZone={setSelectedLocalDeliveryZoneId}
                  onUpdateZone={updateLocalDeliveryZone}
                />
              ) : null}

              {shippingDraft.shippingEnabled ? (
                <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--ch-border)" }}>
                <div className="overflow-visible md:overflow-x-auto">
                  <div className="min-w-0 md:min-w-[1200px]">
                    <div className="hidden grid-cols-[72px_minmax(178px,1.1fr)_112px_112px_110px_100px_100px_130px_88px] gap-2 border-b px-3 py-2 text-sm text-slate-500 md:grid" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                      <span>Estado</span>
                      <span>Entrega</span>
                      <span>CEP ini. opc.</span>
                      <span>CEP fim opc.</span>
                      <span>Valor</span>
                      <span>Prazo mín.</span>
                      <span>Prazo máx.</span>
                      <span>Grátis acima</span>
                      <span>Faixas</span>
                    </div>
                    <div className="max-h-[620px] overflow-y-auto">
                      {shippingDraft.rules.map((rule) => {
                        const deliveryInputClassName = cn(
                          "h-10 min-w-0 rounded-xl border bg-transparent px-2 text-sm outline-none transition disabled:cursor-not-allowed disabled:opacity-45 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20",
                          !rule.active && "text-slate-500",
                        );

                        return (
                          <div
                            key={rule.uf}
                            className="grid gap-2 border-b px-3 py-3 last:border-b-0 md:grid-cols-[72px_minmax(178px,1.1fr)_112px_112px_110px_100px_100px_130px_88px] md:items-center md:py-2"
                            style={{ borderColor: "var(--ch-border)" }}
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-700">{rule.uf}</p>
                              <p className="truncate text-sm text-slate-500">{rule.state}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-1 rounded-xl border p-1" style={{ borderColor: "var(--ch-border)" }}>
                              <button
                                type="button"
                                onClick={() => updateShippingRule(rule.uf, { active: true })}
                                className={cn(
                                  "min-h-8 rounded-lg px-2 text-sm font-semibold transition",
                                  rule.active ? "bg-blue-700 text-white" : "text-slate-500 hover:bg-cyan-400/10 hover:text-cyan-100",
                                )}
                              >
                                Entrego
                              </button>
                              <button
                                type="button"
                                onClick={() => updateShippingRule(rule.uf, { active: false })}
                                className={cn(
                                  "min-h-8 rounded-lg px-2 text-sm font-semibold transition",
                                  !rule.active ? "bg-red-50 text-rose-100" : "text-slate-500 hover:bg-rose-400/10 hover:text-rose-100",
                                )}
                              >
                                Não entrego
                              </button>
                            </div>
                            <input
                              value={rule.cepStart ?? ""}
                              disabled={!rule.active}
                              onChange={(event) => updateShippingRule(rule.uf, { cepStart: cepInput(event.target.value) })}
                              className={deliveryInputClassName}
                              inputMode="numeric"
                              placeholder="todo estado"
                              style={{ borderColor: "var(--ch-border)" }}
                            />
                            <input
                              value={rule.cepEnd ?? ""}
                              disabled={!rule.active}
                              onChange={(event) => updateShippingRule(rule.uf, { cepEnd: cepInput(event.target.value) })}
                              className={deliveryInputClassName}
                              inputMode="numeric"
                              placeholder="todo estado"
                              style={{ borderColor: "var(--ch-border)" }}
                            />
                            <input
                              value={rule.price ?? ""}
                              disabled={!rule.active}
                              onChange={(event) => updateShippingRule(rule.uf, { price: event.target.value.slice(0, 40) })}
                              className={deliveryInputClassName}
                              placeholder="29,90"
                              style={{ borderColor: "var(--ch-border)" }}
                            />
                            <input
                              value={rule.minDays ?? ""}
                              disabled={!rule.active}
                              onChange={(event) => updateShippingRule(rule.uf, { minDays: parseOptionalNumber(event.target.value) })}
                              className={deliveryInputClassName}
                              inputMode="numeric"
                              placeholder="2"
                              style={{ borderColor: "var(--ch-border)" }}
                            />
                            <input
                              value={rule.maxDays ?? ""}
                              disabled={!rule.active}
                              onChange={(event) => updateShippingRule(rule.uf, { maxDays: parseOptionalNumber(event.target.value) })}
                              className={deliveryInputClassName}
                              inputMode="numeric"
                              placeholder="5"
                              style={{ borderColor: "var(--ch-border)" }}
                            />
                            <input
                              value={rule.freeShippingThreshold ?? ""}
                              disabled={!rule.active}
                              onChange={(event) => updateShippingRule(rule.uf, { freeShippingThreshold: event.target.value.slice(0, 40) })}
                              className={deliveryInputClassName}
                              placeholder="300,00"
                              style={{ borderColor: "var(--ch-border)" }}
                            />
                            <button
                              type="button"
                              disabled={!rule.active}
                              onClick={() => setSelectedShippingUf(rule.uf)}
                              className={cn(
                                "h-10 min-w-0 rounded-xl border px-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45",
                                selectedShippingUf === rule.uf ? "border-slate-200 bg-cyan-300/15 text-slate-700" : "text-slate-500 hover:bg-cyan-400/10 hover:text-cyan-100",
                              )}
                              style={{ borderColor: selectedShippingUf === rule.uf ? undefined : "var(--ch-border)" }}
                            >
                              Editar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
              ) : shippingDraft.localDeliveryEnabled ? null : (
                <div className="flex min-h-[280px] items-center justify-center rounded-xl border border-dashed p-8 text-center" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                <div className="max-w-sm">
                  <Truck className="mx-auto h-8 w-8 text-slate-500" />
                  <p className="mt-3 text-sm font-semibold text-slate-200">Entrega e frete desligados</p>
                  <p className="mt-1 text-sm leading-5 text-slate-500">Ative frete por entrega, entrega local ou retirada para orientar os agentes.</p>
                </div>
              </div>
              )}
            </div>
            {shippingFaixasAvailable && selectedShippingRule ? (
              <SubPane show={effectiveShippingSub === "faixas"} className="xl:col-span-2">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <FieldLabel>Serviços e faixas</FieldLabel>
                    <p className="text-sm font-semibold text-slate-200">{selectedShippingRule.uf} - {selectedShippingRule.state}</p>
                  </div>
                  <select
                    value={selectedShippingUf}
                    onChange={(event) => setSelectedShippingUf(event.target.value)}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    {shippingDraft.rules.map((rule) => (
                      <option key={rule.uf} value={rule.uf}>{rule.uf} - {rule.state}</option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 xl:grid-cols-2">
                  {selectedShippingRule.services.map((service) => (
                    <div key={service.id} className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                          <input
                            checked={service.active}
                            type="checkbox"
                            onChange={(event) => updateShippingService(selectedShippingRule.uf, service.id, { active: event.target.checked })}
                          />
                          {service.name}
                        </label>
                        <NeonBadge tone={service.provider === "correios" ? "cyan" : "green"}>{service.provider === "correios" ? "Correios" : "Transp."}</NeonBadge>
                      </div>

                      <input
                        value={service.name}
                        onChange={(event) => updateShippingService(selectedShippingRule.uf, service.id, { name: event.target.value.slice(0, 80) })}
                        className="mt-3 h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="Nome do serviço"
                        style={{ borderColor: "var(--ch-border)" }}
                      />

                      <div className="mt-3 overflow-visible md:overflow-x-auto">
                        <div className="grid min-w-0 gap-2 md:min-w-[520px]">
                          <div className="hidden grid-cols-[22px_minmax(120px,1.4fr)_92px_106px_58px_58px_34px] gap-2 px-1 text-sm text-slate-500 md:grid">
                            <span></span>
                            <span>Faixa</span>
                            <span>Peso</span>
                            <span>Valor</span>
                            <span>Min</span>
                            <span>Max</span>
                            <span></span>
                          </div>
                          {service.tiers.map((tier) => (
                            <div key={tier.id} className="grid gap-2 rounded-xl border border-white/10 p-2 md:grid-cols-[22px_minmax(120px,1.4fr)_92px_106px_58px_58px_34px] md:items-center md:border-0 md:p-0">
                              <input
                                checked={tier.active}
                                type="checkbox"
                                onChange={(event) => updateWeightTier(selectedShippingRule.uf, service.id, tier.id, { active: event.target.checked })}
                              />
                              <input
                                value={tier.name}
                                onChange={(event) => updateWeightTier(selectedShippingRule.uf, service.id, tier.id, { name: event.target.value.slice(0, 80) })}
                                className="h-9 min-w-0 rounded-xl border bg-transparent px-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                placeholder="Faixa"
                                style={{ borderColor: "var(--ch-border)" }}
                              />
                              <input
                                value={tier.maxWeightGrams ?? ""}
                                onChange={(event) => updateWeightTier(selectedShippingRule.uf, service.id, tier.id, { maxWeightGrams: parseOptionalNumber(event.target.value) })}
                                className="h-9 min-w-0 rounded-xl border bg-transparent px-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                inputMode="numeric"
                                placeholder="g"
                                style={{ borderColor: "var(--ch-border)" }}
                              />
                              <input
                                value={tier.price ?? ""}
                                onChange={(event) => updateWeightTier(selectedShippingRule.uf, service.id, tier.id, { price: event.target.value.slice(0, 40) })}
                                className="h-9 min-w-0 rounded-xl border bg-transparent px-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                placeholder="R$"
                                style={{ borderColor: "var(--ch-border)" }}
                              />
                              <input
                                value={tier.minDays ?? ""}
                                onChange={(event) => updateWeightTier(selectedShippingRule.uf, service.id, tier.id, { minDays: parseOptionalNumber(event.target.value) })}
                                className="h-9 min-w-0 rounded-xl border bg-transparent px-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                inputMode="numeric"
                                placeholder="min"
                                style={{ borderColor: "var(--ch-border)" }}
                              />
                              <input
                                value={tier.maxDays ?? ""}
                                onChange={(event) => updateWeightTier(selectedShippingRule.uf, service.id, tier.id, { maxDays: parseOptionalNumber(event.target.value) })}
                                className="h-9 min-w-0 rounded-xl border bg-transparent px-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                inputMode="numeric"
                                placeholder="max"
                                style={{ borderColor: "var(--ch-border)" }}
                              />
                              <button
                                type="button"
                                onClick={() => removeWeightTier(selectedShippingRule.uf, service.id, tier.id)}
                                className="grid h-9 w-9 place-items-center rounded-xl border text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-100"
                                style={{ borderColor: "var(--ch-border)" }}
                                title="Remover faixa"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => addWeightTier(selectedShippingRule.uf, service.id)}
                        className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
                        style={{ borderColor: "var(--ch-border)" }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adicionar faixa
                      </button>
                    </div>
                  ))}
                </div>
              </SubPane>
            ) : null}

            {shippingDraft.shippingEnabled ? (
              <SubPane show={effectiveShippingSub === "cep"} className="xl:col-span-2">
                <div className="grid gap-3 lg:grid-cols-[minmax(180px,1fr)_140px_150px]">
                  <select
                    value={quoteItemId}
                    onChange={(event) => setQuoteItemId(event.target.value)}
                    className="h-11 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="">Selecionar produto</option>
                    {visibleItems.map((item) => (
                      <option key={item.id} value={item.id}>{item.title}</option>
                    ))}
                  </select>
                  <input
                    value={quoteCep}
                    onChange={(event) => setQuoteCep(cepInput(event.target.value))}
                    className="h-11 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="numeric"
                    placeholder="CEP destino"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <button
                    type="button"
                    disabled={!canCalculateQuote}
                    onClick={calculateQuote}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    {calculatingQuote ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
                    Calcular
                  </button>
                </div>

                {quoteResult ? (
                  <div className="mt-3 rounded-xl border p-3" style={{ borderColor: "var(--ch-border)" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-200">
                        {quoteResult.destination ? `${quoteResult.destination.uf} - ${quoteResult.destination.state}` : "Destino não identificado"}
                      </p>
                      {quoteResult.item ? (
                        <p className="text-sm text-slate-500">
                          {formatSalesCatalogWeight(quoteResult.item.weightGrams)}
                          {quoteResult.item.weightSource === "default" ? " estimado" : ""}
                        </p>
                      ) : null}
                    </div>

                    {quoteResult.error ? (
                      <p className="mt-2 text-sm text-amber-800">{quoteResult.error}</p>
                    ) : null}

                    {quoteResult.quotes.length > 0 ? (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {quoteResult.quotes.map((quote) => (
                          <div key={`${quote.serviceId}-${quote.price}-${quote.minDays}-${quote.maxDays}`} className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-100">{quote.serviceName}</p>
                              <NeonBadge tone={quote.provider === "correios" ? "cyan" : "green"}>{quote.provider === "correios" ? "Correios" : quote.provider === "carrier" ? "Transp." : "Manual"}</NeonBadge>
                            </div>
                            <p className="mt-2 text-[18px] font-semibold text-slate-700">{quote.price}</p>
                            <p className="mt-1 text-sm text-slate-500">{formatQuoteDeadline(quote.minDays, quote.maxDays)}</p>
                            {quote.notes ? <p className="mt-2 line-clamp-2 text-sm leading-4 text-slate-500">{quote.notes}</p> : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </SubPane>
            ) : null}
          </div>
          {effectiveShippingSub !== "cep" ? (
            <button
              type="button"
              disabled={!selectedCompanyId || savingShipping}
              onClick={saveShippingSettings}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingShipping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar entrega, frete e localização
            </button>
          ) : null}
        </Panel>
      ) : activeTab === "checkout" ? (
        <div className="grid gap-4">
          <Panel title="Checkouts e pedidos" eyebrow={selectedCompany?.name ?? "acompanhamento"} tone="cyan" compact>
            <CheckoutStageOverview summary={checkoutSummary} />
            <CheckoutStageFilterBar
              className="mt-4"
              value={checkoutStageFilter}
              onChange={setCheckoutStageFilter}
            />

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-5 text-amber-100">
              Checkouts abandonados sao calculados a partir de pedidos pendentes sem pagamento confirmado por mais de {abandonedCheckoutMinutes} minuto(s). Eles continuam no historico do lead e nao entram como produto cadastrado.
            </div>

            {filteredCheckoutRecords.length > 0 ? (
              <div className="mt-4 grid gap-3">
                {filteredCheckoutRecords.map((record) => (
                  <CheckoutRecordCard key={`${record.order.id}-${record.paymentSession?.id ?? "no-session"}`} record={record} />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed px-4 py-10 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                Nenhum checkout encontrado neste filtro.
              </div>
            )}
          </Panel>
        </div>
      ) : activeTab === "payments" ? (
        <div className="grid gap-4">
          <Panel title="Sessoes de pagamento" eyebrow={selectedCompany?.name ?? "checkout"} tone="amber" compact>
            <CommerceRevenueOverview summary={commerceSummary} />
            <CommercialFlowFilterBar
              className="mt-4"
              value={paymentFlowFilter}
              onChange={setPaymentFlowFilter}
            />

            {filteredPaymentSessions.length > 0 ? (
              <div className="mt-4 grid gap-3">
                {filteredPaymentSessions.slice(0, 12).map((session) => (
                  <PaymentSessionCard key={session.id} session={session} />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed px-4 py-10 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                Nenhum checkout encontrado neste filtro.
              </div>
            )}
          </Panel>
        </div>
      ) : activeTab === "orders" ? (
        <div className="grid gap-4">
          <PanelTabs
            variant="sub"
            label="Partes dos pedidos"
            value={ordersSub}
            onChange={setOrdersSub}
            items={[
              { id: "pedidos", label: "Pedidos" },
              { id: "novo", label: "Novo pedido" },
            ]}
          />
          {ordersSub === "novo" ? (
          <Panel id="sales-catalog-tour-orders" title="Novo pedido WhatsApp" eyebrow={selectedCompany?.name ?? "empresa"} tone="violet" compact>
            <div className="space-y-3">
              <label className={companies.length > 1 ? "block" : "hidden"}>
                <FieldLabel>Empresa</FieldLabel>
                <select
                  value={selectedCompanyId}
                  onChange={(event) => changeCompany(event.target.value)}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <FieldLabel>Produto do pedido</FieldLabel>
                <select
                  value={orderItemId}
                  onChange={(event) => selectOrderItem(event.target.value)}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  <option value="">Selecionar item do catálogo</option>
                  {visibleItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}{item.offer.salePrice ? ` - ${item.offer.salePrice}` : item.price ? ` - ${item.price}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {selectedOrderItem?.skus.length ? (
                <label className="block">
                  <FieldLabel>SKU / variação</FieldLabel>
                  <select
                    value={orderSkuId}
                    onChange={(event) => {
                      const sku = selectedOrderItem.skus.find((entry) => entry.id === event.target.value) ?? null;
                      setOrderSkuId(event.target.value);
                      setOrderTotal(sku?.salePrice ?? sku?.price ?? selectedOrderItem.offer.salePrice ?? selectedOrderItem.price ?? "");
                    }}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="">Sem SKU especifico</option>
                    {selectedOrderItem.skus.map((sku) => (
                      <option key={sku.id ?? sku.skuCode} value={sku.id ?? ""}>
                        {sku.skuCode}{sku.title ? ` - ${sku.title}` : ""}{sku.salePrice ? ` - ${sku.salePrice}` : sku.price ? ` - ${sku.price}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)]">
                <label className="block">
                  <FieldLabel>Qtd.</FieldLabel>
                  <input
                    value={orderQuantity}
                    onChange={(event) => setOrderQuantity(digitsOnly(event.target.value, 5) || "1")}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="numeric"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Total</FieldLabel>
                  <input
                    value={orderTotal}
                    onChange={(event) => setOrderTotal(event.target.value.slice(0, 80))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="R$ 197,00"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
              </div>

              <SubPane show title="Lead no WhatsApp" icon={MessageSquareText}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={orderCustomerName}
                    onChange={(event) => setOrderCustomerName(event.target.value.slice(0, 140))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Nome do lead"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <input
                    value={orderCustomerPhone}
                    onChange={(event) => setOrderCustomerPhone(event.target.value.slice(0, 40))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Telefone WhatsApp"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <input
                    value={orderCustomerDocument}
                    onChange={(event) => setOrderCustomerDocument(event.target.value.slice(0, 40))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="CPF/CNPJ opcional"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <input
                    value={orderCustomerEmail}
                    onChange={(event) => setOrderCustomerEmail(event.target.value.slice(0, 160))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="E-mail opcional"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </div>
              </SubPane>

              <SubPane show title="Entrega e pagamento" icon={Truck}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={orderDestinationCep}
                    onChange={(event) => setOrderDestinationCep(cepInput(event.target.value))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="numeric"
                    placeholder="CEP"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <input
                    value={orderShippingTotal}
                    onChange={(event) => setOrderShippingTotal(event.target.value.slice(0, 80))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Frete"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <input
                    value={orderPaymentMethod}
                    onChange={(event) => setOrderPaymentMethod(event.target.value.slice(0, 80))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Pagamento: Pix, link, boleto"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <input
                    value={orderShippingMethod}
                    onChange={(event) => setOrderShippingMethod(event.target.value.slice(0, 80))}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Entrega: PAC, Sedex, retirada"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </div>
                <input
                  value={orderDestinationAddress}
                  onChange={(event) => setOrderDestinationAddress(event.target.value.slice(0, 300))}
                  className="mt-3 h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Endereço de entrega"
                  style={{ borderColor: "var(--ch-border)" }}
                />
              </SubPane>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <FieldLabel>Pedido</FieldLabel>
                  <select
                    value={orderStatus}
                    onChange={(event) => setOrderStatus(event.target.value as SalesCatalogOrderStatus)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    {orderStatusOptions.map((option) => (
                      <option key={option} value={option}>{formatSalesCatalogOrderStatus(option)}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <FieldLabel>Pagamento</FieldLabel>
                  <select
                    value={orderPaymentStatus}
                    onChange={(event) => setOrderPaymentStatus(event.target.value as SalesCatalogPaymentStatus)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    {paymentStatusOptions.map((option) => (
                      <option key={option} value={option}>{formatSalesCatalogPaymentStatus(option)}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <FieldLabel>Execucao</FieldLabel>
                  <select
                    value={orderFulfillmentStatus}
                    onChange={(event) => setOrderFulfillmentStatus(event.target.value as SalesCatalogFulfillmentStatus)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    {fulfillmentStatusOptions.map((option) => (
                      <option key={option} value={option}>{formatSalesCatalogFulfillmentStatus(option)}</option>
                    ))}
                  </select>
                </label>
              </div>

              <textarea
                value={orderInternalNotes}
                onChange={(event) => setOrderInternalNotes(event.target.value.slice(0, 1200))}
                className="min-h-24 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Observações internas do pedido, combinado no WhatsApp, comprovante, restricoes ou próximo passo."
                style={{ borderColor: "var(--ch-border)" }}
              />

              <button
                type="button"
                disabled={!canCreateOrder}
                onClick={createOrder}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creatingOrder ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardList className="h-4 w-4" />}
                Registrar pedido
              </button>
            </div>
          </Panel>
          ) : (
          <Panel title="Pedidos WhatsApp" eyebrow={selectedCompany?.name ?? "acompanhamento"} tone="amber" compact>
            <CommerceRevenueOverview summary={commerceSummary} />
            <CommercialFlowFilterBar
              className="mt-4"
              value={orderFlowFilter}
              onChange={setOrderFlowFilter}
            />

            {filteredOrders.length > 0 ? (
              <div className="mt-4 grid gap-3">
                {filteredOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    paymentSession={visiblePaymentSessions.find((session) => session.id === order.latestPaymentSessionId || session.orderId === order.id) ?? null}
                    order={order}
                    paymentLoading={creatingPaymentSessionId === order.id}
                    updating={updatingOrderId === order.id}
                    onCreatePayment={() => createOrderPaymentSession(order)}
                    onUpdate={(patch) => updateOrder(order, patch)}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed px-4 py-10 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                Nenhum pedido encontrado neste filtro.
              </div>
            )}
          </Panel>
          )}
        </div>
      ) : (
        <div className={cn(
          "grid gap-4",
          activeTab === "products"
            ? "grid-cols-1"
            : "xl:grid-cols-[minmax(320px,0.72fr)_minmax(0,1fr)]",
        )}>
        {activeTab === "products" ? (
          <PanelTabs
            variant="sub"
            label="Partes dos produtos"
            value={productsSub}
            onChange={setProductsSub}
            items={[
              { id: "itens", label: "Itens cadastrados" },
              { id: "novo", label: "Cadastrar produto" },
              { id: "whatsapp", label: "Catálogo do WhatsApp" },
              { id: "importar", label: "Importar com IA", hidden: !salesCatalogAiImportPanelEnabled },
              { id: "carrinho", label: "Aumento de carrinho" },
            ]}
          />
        ) : null}
        <div className={activeTab === "products" ? "contents" : "space-y-4"}>
          {activeTab === "products" ? (
          <>
          {!hasConfiguredSettings ? (
            <div className="order-0 rounded-xl border border-amber-200 bg-amber-300/10 px-4 py-3 text-sm text-amber-50 xl:col-span-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <Settings2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
                  <div className="min-w-0">
                    <p className="font-semibold text-amber-100">Configuração do catálogo pendente</p>
                    <p className="mt-1 text-slate-600">Você já pode cadastrar produtos. Complete a configuração depois para regras de pagamento, pedidos e WhatsApp.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("setup")}
                  className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-300/10"
                  style={{ borderColor: "rgba(252, 211, 77, 0.35)" }}
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Configurar
                </button>
              </div>
            </div>
          ) : null}
          {salesCatalogAiImportPanelEnabled && productsSub === "importar" ? (
            <SalesCatalogImportPanel
              companies={companies}
              companyName={selectedCompany?.name ?? "empresa"}
              connectedInstances={connectedWhatsappInstances}
              creating={creatingCatalogImport}
              categoryOptions={configuredCategoryOptions}
              defaultDestination={catalogImportDefaultDestination}
              files={catalogImportFiles}
              jobs={catalogImportJobs}
              jobNotices={catalogImportJobNotices}
              jobPatches={catalogImportPatches}
              loading={loadingCatalogImports}
              cancelingJobId={cancelingCatalogImportId}
              deletingJobId={deletingCatalogImportId}
              publishingJobId={publishingCatalogImportId}
              savingJobId={savingCatalogImportId}
              sourceKind={catalogImportSourceKind}
              sourcePlatform={catalogImportSourcePlatform}
              sourceText={catalogImportText}
              selectedAgentScopeId={catalogImportAgentScopeId}
              selectedCompanyId={selectedCompanyId}
              targetMode={catalogImportTargetMode}
              title={catalogImportTitle}
              onChangeAgentScope={setCatalogImportAgentScopeId}
              onChangeCompany={changeCompany}
              onChangeFiles={handleCatalogImportFiles}
              onChangeItem={updateCatalogImportItem}
              onChangeSourcePlatform={handleCatalogImportSourcePlatform}
              onChangeSourceText={setCatalogImportText}
              onChangeTargetMode={handleCatalogImportTargetMode}
              onChangeTitle={setCatalogImportTitle}
              onCancel={cancelCatalogImport}
              onCreate={createCatalogImport}
              onDelete={deleteCatalogImport}
              onOpenMonitor={openCatalogImportMonitor}
              onPublish={publishCatalogImport}
              onRefresh={refreshCatalogImports}
              onSaveReview={saveCatalogImportReview}
            />
          ) : null}
          {catalogImportMonitor?.open ? (
            <CatalogImportProgressModal
              job={monitoredCatalogImportJob}
              canceling={monitoredCatalogImportJob ? cancelingCatalogImportId === monitoredCatalogImportJob.id : false}
              loading={loadingCatalogImports || creatingCatalogImport}
              monitor={catalogImportMonitor}
              onCancel={cancelCatalogImport}
              onClose={closeCatalogImportMonitor}
              onReview={reviewCatalogImport}
              onRefresh={refreshCatalogImports}
            />
          ) : null}
          {productsSub === "whatsapp" ? (
          <WhatsAppCatalogBridgePanel
            className="order-2"
            companies={companies}
            companyName={selectedCompany?.name ?? "empresa"}
            canExport={canExportWhatsappCatalog}
            canImport={canImportWhatsappCatalog}
            connectedInstances={connectedWhatsappInstances}
            categoryOptions={configuredCategoryOptions}
            exportItemIds={selectedCatalogExportItems.map((item) => item.id)}
            exporting={exportingWhatsappCatalog}
            importing={importing}
            items={visibleWhatsappCatalogItems}
            importJobs={whatsappCatalogImportJobs}
            jobNotices={catalogImportJobNotices}
            jobPatches={catalogImportPatches}
            loadingImports={loadingCatalogImports}
            cancelingJobId={cancelingCatalogImportId}
            deletingJobId={deletingCatalogImportId}
            publishingJobId={publishingCatalogImportId}
            savingJobId={savingCatalogImportId}
            selectedExportInstanceId={selectedCatalogExportInstance?.id ?? ""}
            selectedImportInstanceId={selectedCatalogImportInstance?.id ?? ""}
            selectedCompanyId={selectedCompanyId}
            onChangeCompany={changeCompany}
            onChangeExportInstance={setSelectedCatalogExportInstanceId}
            onChangeImportInstance={setSelectedCatalogImportInstanceId}
            onChangeImportItem={updateCatalogImportItem}
            onCancelImportJob={cancelCatalogImport}
            onDeleteImportJob={deleteCatalogImport}
            onExport={exportWhatsappCatalog}
            onImport={importWhatsappCatalog}
            onOpenImportMonitor={openCatalogImportMonitor}
            onPublishImportJob={publishCatalogImport}
            onRefreshImportJobs={refreshCatalogImports}
            onSaveImportJobReview={saveCatalogImportReview}
            onToggleExportItem={toggleWhatsappExportItem}
          />
          ) : null}
          {editingItemId ? (
            <div aria-hidden="true" className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-sm" />
          ) : null}
          {productsSub === "novo" || editingItemId ? (
          <Panel
            action={editingItemId ? (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-900/5 hover:text-slate-950"
                style={{ borderColor: "var(--ch-border)" }}
              >
                <X className="h-3.5 w-3.5" />
                Fechar
              </button>
            ) : undefined}
            className={cn(
              editingItemId
                ? "fixed inset-x-3 top-3 z-50 mx-auto max-h-[calc(100vh-1.5rem)] max-w-5xl overflow-y-auto sm:inset-x-6 sm:top-6 sm:max-h-[calc(100vh-3rem)]"
                : "order-1 overflow-visible",
            )}
            id="sales-catalog-tour-products"
            title={editingItemId ? "Editar produto" : "Cadastrar produto manualmente"}
            eyebrow={selectedCompany?.name ?? "empresa"}
            tone="cyan"
            compact
          >
            <div className="space-y-3">
            <SalesProductFormTabs activeTab={productFormTab} onChange={setProductFormTab} tabs={salesCatalogProductFormTabs} />

            <div className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_120px_130px_110px_130px_120px]" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <div className="min-w-0">
                <p className="text-sm text-slate-500">produto</p>
                <p className="mt-1 truncate text-base font-semibold text-slate-100">{title.trim() || "Novo produto"}</p>
              </div>
              <MiniStat label="preço" value={price.trim() || "Sem preço"} />
              <MiniStat label="cobrança" value={formatBillingCycleWithInterval(billingCycle, billingInterval)} />
              <MiniStat label="status" value={status} />
              <button type="button" onClick={() => setProductFormTab("media")} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10" style={{ borderColor: "var(--ch-border)" }}>
                <Upload className="h-3.5 w-3.5" />
                {files.length + editingMedia.length} midias
              </button>
              <button type="button" disabled={!canCreate} onClick={createItem} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50">
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Salvar
              </button>
            </div>

            {productFormTab === "essential" ? (
              <>
            <label className={companies.length > 1 ? "block" : "hidden"}>
              <FieldLabel>Empresa</FieldLabel>
              <select
                value={selectedCompanyId}
                onChange={(event) => changeCompany(event.target.value)}
                className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                style={{ borderColor: "var(--ch-border)" }}
              >
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>{company.name}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <FieldLabel>Nome</FieldLabel>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value.slice(0, 120))}
                className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Ex.: Plano mensal, camiseta preta, consulta inicial"
                style={{ borderColor: "var(--ch-border)" }}
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <FieldLabel>Categoria</FieldLabel>
                {categoryOptions.length > 0 ? (
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="">Selecionar categoria</option>
                    {categoryOptions.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={category}
                    onChange={(event) => setCategory(event.target.value.slice(0, 80))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Produto, serviço, plano"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                )}
              </label>
              <label className="block">
                <FieldLabel>Valor</FieldLabel>
                <input
                  value={price}
                  onChange={(event) => setPrice(event.target.value.slice(0, 60))}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="R$ 197,00"
                  style={{ borderColor: "var(--ch-border)" }}
                />
              </label>
            </div>

            <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <FieldLabel>Ação do item</FieldLabel>
              <div className="grid gap-2 sm:grid-cols-2">
                <DestinationButton
                  active={salesDestination === "connectyhub_checkout"}
                  icon={CreditCard}
                  label="Venda na loja"
                  onClick={() => { actionEdited.current = true; setSalesDestination("connectyhub_checkout"); }}
                />
                <DestinationButton disabled={!agendaActivation.enabled} active={salesDestination === "appointment"} icon={CalendarDays} label="Agendamento" onClick={() => { actionEdited.current = true; setSalesDestination("appointment"); }} />
                <DestinationButton active={salesDestination === "manual_handoff"} icon={MessageCircle} label="Solicitar atendimento" onClick={() => { actionEdited.current = true; setSalesDestination("manual_handoff"); }} />
                <DestinationButton
                  active={salesDestination === "external_site"}
                  icon={ExternalLink}
                  label="Site externo"
                  onClick={() => { actionEdited.current = true; setSalesDestination("external_site"); }}
                />
              </div>

              {!agendaActivation.enabled ? <AgendaActivationNotice companyId={selectedCompanyId} loading={agendaActivation.loading} /> : null}
              {salesDestination === "appointment" ? <AgendaResourceSelect companyId={selectedCompanyId} value={agendaResourceId} onChange={setAgendaResourceId} /> : null}
              <div className="mt-3 grid gap-3 sm:grid-cols-[220px_minmax(0,1fr)]">
                <label className="block">
                  <FieldLabel>Chamar o cliente de novo (dias)</FieldLabel>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={returnAfterDays}
                    onChange={(event) => setReturnAfterDays(event.target.value.slice(0, 3))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Padrão da atividade"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <div className="text-sm leading-5 text-slate-500">
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={returnRepeat} disabled={!returnAfterDays || returnAfterDays === "0"} onChange={(event) => setReturnRepeat(event.target.checked)} />
                    Repetir se o cliente não voltar (até 2 vezes)
                  </label>
                  Depois da compra paga, o agente chama o cliente nesse prazo (ex.: corte 25, pizza 7, suplemento 30).
                  Vazio usa o padrão da atividade; 0 desliga para este produto.
                </div>
              </div>
              {salesDestination === "external_site" ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                  <label className="block">
                    <FieldLabel>Link do produto</FieldLabel>
                    <input
                      value={productUrl}
                      onChange={(event) => setProductUrl(event.target.value.slice(0, 1000))}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="https://site.com/produto"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Texto do botão</FieldLabel>
                    <input
                      value={externalButtonLabel}
                      onChange={(event) => setExternalButtonLabel(event.target.value.slice(0, 48))}
                      className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder={title.trim() || "Comprar agora"}
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                </div>
              ) : null}
            </div>

            <div className="block">
              <FieldLabel>Selo de destaque</FieldLabel>
              <HighlightLabelInput
                value={highlightLabel}
                onChange={setHighlightLabel}
                inputClassName="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                inputStyle={{ borderColor: "var(--ch-border)" }}
                placeholder="Ex.: Mais vendido, Mais procurado, Oferta especial"
                suggestions={highlightLabelSuggestions}
              />
            </div>

            <div className="grid gap-3 rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <label className="flex items-start gap-3">
                <input
                  checked={storeFeatured}
                  className="mt-1 h-4 w-4"
                  onChange={(event) => {
                    setStoreFeatured(event.target.checked);
                    if (event.target.checked) {
                      setStoreFeaturedRank("1");
                    } else {
                      setStoreFeaturedRank("");
                    }
                  }}
                  type="checkbox"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-100">Produto no carrossel da loja</span>
                  <span className="mt-1 block text-sm leading-4 text-slate-500">
                    Marque quantos produtos quiser para o carrossel do topo da loja publica. Para ficar bonito no celular e no computador, prefira imagem quadrada em PNG sem fundo.
                  </span>
                </span>
              </label>
              {storeFeatured ? (
                <label className="block">
                  <FieldLabel>Ordem no carrossel</FieldLabel>
                  <input
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="numeric"
                    max="999"
                    min="1"
                    onChange={(event) => setStoreFeaturedRank(event.target.value.replace(/\D/g, "").slice(0, 3))}
                    placeholder="Ex.: 1"
                    style={{ borderColor: "var(--ch-border)" }}
                    type="number"
                    value={storeFeaturedRank}
                  />
                  <span className="mt-1 block text-sm leading-4 text-slate-500">
                    Produtos com número menor aparecem primeiro. Se deixar igual, a loja usa a ordem mais recente.
                  </span>
                </label>
              ) : null}
            </div>

            <label className="block">
              <FieldLabel>Descrição comercial</FieldLabel>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value.slice(0, 1800))}
                className="min-h-28 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="O que e, para quem serve, principais benefícios, entrega, garantias e condições."
                style={{ borderColor: "var(--ch-border)" }}
              />
            </label>
              </>
            ) : null}

            {productFormTab === "pricing" ? <FoodCompositionEditor value={foodComposition} onChange={setFoodComposition} /> : null}
            {productFormTab === "pricing" ? (
            <div className="grid gap-3">
            <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <div className="mb-3 flex items-center gap-2">
                <BadgePercent className="h-4 w-4 text-emerald-700" />
                <FieldLabel>Modelo de cobrança</FieldLabel>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <FieldLabel>Modelo de cobrança</FieldLabel>
                  <select
                    value={billingCycle}
                    onChange={(event) => {
                      const nextCycle = event.target.value as SalesCatalogBillingCycle;
                      setBillingCycle(nextCycle);
                      setBillingInterval(nextCycle === "recurring" ? billingInterval : "month");
                      if (nextCycle === "recurring" && fulfillmentMode !== "subscription") {
                        setFulfillmentMode("subscription");
                      }
                    }}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="one_time">Pagamento único</option>
                    <option value="recurring">Recorrente</option>
                  </select>
                </label>
                <label className="block">
                  <FieldLabel>Periodicidade</FieldLabel>
                  <select
                    value={billingInterval}
                    disabled={billingCycle !== "recurring"}
                    onChange={(event) => setBillingInterval(event.target.value as SalesCatalogBillingInterval)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none disabled:opacity-50 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="week">Semanal</option>
                    <option value="month">Mensal</option>
                    <option value="quarter">Trimestral</option>
                    <option value="year">Anual</option>
                  </select>
                </label>
              </div>
              <p className="mt-3 text-sm leading-4 text-slate-500">
                A recorrencia também precisa estar habilitada em Conexões / Asaas para o agente vender como assinatura.
              </p>
            </div>

            <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <div className="mb-3 flex items-center gap-2">
                <BadgePercent className="h-4 w-4 text-emerald-700" />
                <FieldLabel>Oferta e fechamento</FieldLabel>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <FieldLabel>Valor promocional</FieldLabel>
                  <input
                    value={salePrice}
                    onChange={(event) => setSalePrice(event.target.value.slice(0, 60))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="R$ 147,00"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Cupom</FieldLabel>
                  <input
                    value={couponCode}
                    onChange={(event) => setCouponCode(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]+/g, "").slice(0, 32))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="WHATS10"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <FieldLabel>Inicio</FieldLabel>
                  <input
                    value={saleStartsAt}
                    onChange={(event) => setSaleStartsAt(event.target.value)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    type="date"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Fim</FieldLabel>
                  <input
                    value={saleEndsAt}
                    onChange={(event) => setSaleEndsAt(event.target.value)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    type="date"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
              </div>
              <div className="mt-3 grid gap-3">
                <input
                  value={couponDescription}
                  onChange={(event) => setCouponDescription(event.target.value.slice(0, 160))}
                  className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Ex.: 10% de desconto para pedidos fechados no WhatsApp"
                  style={{ borderColor: "var(--ch-border)" }}
                />
                <input
                  value={callToAction}
                  onChange={(event) => setCallToAction(event.target.value.slice(0, 180))}
                  className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Ex.: Posso reservar essa oferta para você agora?"
                  style={{ borderColor: "var(--ch-border)" }}
                />
                <input
                  value={offerNotes}
                  onChange={(event) => setOfferNotes(event.target.value.slice(0, 240))}
                  className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Condicoes: não cumulativo, válido enquanto houver estoque, pagamento via Pix"
                  style={{ borderColor: "var(--ch-border)" }}
                />
              </div>
            </div>
            </div>
            ) : null}

            {productFormTab === "page" ? (
            <div className="grid gap-3">
              <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                <div className="mb-3 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-emerald-700" />
                  <FieldLabel>Conteúdo da página do produto</FieldLabel>
                </div>
                <p className="mb-3 text-sm leading-4 text-slate-500">
                  Campos opcionais para enriquecer a página pública. Se ficar vazio, a loja usa os textos padrão do produto.
                </p>
                <div className="grid gap-3">
                  <label className="block">
                    <FieldLabel>Descrição completa</FieldLabel>
                    <textarea
                      value={pageFullDescription}
                      onChange={(event) => setPageFullDescription(event.target.value.slice(0, 1800))}
                      className="min-h-28 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="Texto mais completo que aparece na aba Descrição completa. Se deixar vazio, usa a descrição comercial."
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <div className="grid gap-3 lg:grid-cols-3">
                    <label className="block">
                      <FieldLabel>Modo de uso</FieldLabel>
                      <textarea
                        value={pageUsage}
                        onChange={(event) => setPageUsage(event.target.value.slice(0, 1800))}
                        className="min-h-32 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="Ex.: como utilizar, preparo, cuidados, indicação de acompanhamento ou passo a passo."
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                    <label className="block">
                      <FieldLabel>Informações de envio</FieldLabel>
                      <textarea
                        value={pageShippingInfo}
                        onChange={(event) => setPageShippingInfo(event.target.value.slice(0, 1800))}
                        className="min-h-32 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="Ex.: prazo, embalagem, rastreio, retirada, envio discreto ou combinação pelo WhatsApp."
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                    <label className="block">
                      <FieldLabel>Perguntas frequentes</FieldLabel>
                      <textarea
                        value={pageFaq}
                        onChange={(event) => setPageFaq(event.target.value.slice(0, 1800))}
                        className="min-h-32 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="Ex.: perguntas e respostas comuns sobre o produto, compra, envio ou atendimento."
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                  </div>
                  <label className="block">
                    <FieldLabel>Aviso importante</FieldLabel>
                    <textarea
                      value={pageImportantNotice}
                      onChange={(event) => setPageImportantNotice(event.target.value.slice(0, 520))}
                      className="min-h-20 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="Ex.: Confira os dados antes de finalizar. O atendimento continua pelo WhatsApp oficial da loja."
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-emerald-700" />
                    <FieldLabel>Detalhes rápidos adicionais</FieldLabel>
                  </div>
                  <button
                    type="button"
                    onClick={addPageQuickDetail}
                    disabled={pageQuickDetails.length >= 8}
                    className="inline-flex min-h-8 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar detalhe
                  </button>
                </div>

                {pageQuickDetails.length > 0 ? (
                  <div className="grid gap-2">
                    {pageQuickDetails.map((detail) => (
                      <div key={detail.id} className="grid gap-2 sm:grid-cols-[minmax(120px,0.42fr)_minmax(0,1fr)_40px]">
                        <input
                          value={detail.label}
                          onChange={(event) => updatePageQuickDetail(detail.id, { label: event.target.value.slice(0, 42) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          placeholder="Rótulo"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <input
                          value={detail.value}
                          onChange={(event) => updatePageQuickDetail(detail.id, { value: event.target.value.slice(0, 90) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          placeholder="Valor exibido"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <button
                          type="button"
                          onClick={() => removePageQuickDetail(detail.id)}
                          className="grid h-10 place-items-center rounded-xl border text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-100"
                          style={{ borderColor: "var(--ch-border)" }}
                          title="Remover detalhe"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed px-3 py-4 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                    Sem detalhes adicionais. Categoria, entrega e disponibilidade já aparecem automaticamente na página.
                  </p>
                )}
              </div>
            </div>
            ) : null}

            {productFormTab === "stock" ? (
              <>
            {productAttributes.length > 0 ? (
              <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
                <div className="mb-3 flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
                  <FieldLabel>Variações deste item</FieldLabel>
                </div>
                <div className="space-y-3">
                  {productAttributes.map((attribute) => (
                    <div key={attribute.id}>
                      <p className="mb-2 text-sm font-semibold text-slate-600">{attribute.name}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {attribute.values.map((value) => {
                          const checked = (selectedAttributes[attribute.id] ?? []).includes(value);
                          return (
                            <button
                              key={`${attribute.id}-${value}`}
                              type="button"
                              onClick={() => toggleSelectedAttribute(attribute, value)}
                              className={cn(
                                "inline-flex min-h-8 items-center gap-1.5 rounded-xl border px-2.5 text-sm transition",
                                checked ? "border-slate-200 bg-cyan-300/15 text-slate-700" : "text-slate-500 hover:bg-cyan-400/10 hover:text-cyan-100",
                              )}
                              style={{ borderColor: checked ? undefined : "var(--ch-border)" }}
                            >
                              {checked ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                              {value}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <div className="mb-3 flex items-center gap-2">
                <PackagePlus className="h-4 w-4 text-emerald-700" />
                <FieldLabel>Estoque deste item</FieldLabel>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <FieldLabel>Disponibilidade</FieldLabel>
                  <select
                    value={inventoryStatus}
                    onChange={(event) => setInventoryStatus(event.target.value as SalesCatalogStockStatus)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="in_stock">Disponivel</option>
                    <option value="out_of_stock">Esgotado</option>
                    <option value="on_backorder">Sob encomenda</option>
                  </select>
                </label>
                <label className="block">
                  <FieldLabel>Quantidade</FieldLabel>
                  <input
                    value={stockQuantity}
                    onChange={(event) => setStockQuantity(digitsOnly(event.target.value, 7))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="numeric"
                    placeholder={inventoryEnabled ? "Unidades" : "Opcional"}
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Alerta baixo</FieldLabel>
                  <input
                    value={lowStockThreshold}
                    onChange={(event) => setLowStockThreshold(digitsOnly(event.target.value, 7))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="numeric"
                    placeholder="Unidades"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[190px_minmax(0,1fr)]">
                <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                  <span className="text-slate-600">Aceita encomenda</span>
                  <input
                    checked={allowBackorder}
                    type="checkbox"
                    onChange={(event) => setAllowBackorder(event.target.checked)}
                  />
                </label>
                <input
                  value={inventoryNotes}
                  onChange={(event) => setInventoryNotes(event.target.value.slice(0, 240))}
                  className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Ex.: reposição toda sexta, poucas unidades, lote sob pedido"
                  style={{ borderColor: "var(--ch-border)" }}
                />
              </div>
            </div>

            <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tags className="h-4 w-4 text-emerald-700" />
                  <FieldLabel>SKUs e variações vendaveis</FieldLabel>
                </div>
                <button
                  type="button"
                  onClick={addSkuDraft}
                  className="inline-flex min-h-8 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar SKU
                </button>
              </div>

              {skuDrafts.length > 0 ? (
                <div className="grid gap-3">
                  {skuDrafts.map((sku, index) => (
                    <div key={`${sku.id ?? "new"}-${index}`} className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
                      <div className="grid gap-2 lg:grid-cols-[140px_minmax(160px,1fr)_minmax(180px,1.2fr)_90px]">
                        <input
                          value={sku.skuCode}
                          onChange={(event) => updateSkuDraft(index, { skuCode: skuCodeInput(event.target.value) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          placeholder="SKU"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <input
                          value={sku.title}
                          onChange={(event) => updateSkuDraft(index, { title: event.target.value.slice(0, 120) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          placeholder="Nome interno"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <input
                          value={sku.attributesText}
                          onChange={(event) => updateSkuDraft(index, { attributesText: event.target.value.slice(0, 220) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          placeholder="Atributo: opção; atributo: opção"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <button
                          type="button"
                          onClick={() => removeSkuDraft(index)}
                          className="grid h-10 place-items-center rounded-xl border text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-100"
                          style={{ borderColor: "var(--ch-border)" }}
                          title="Remover SKU"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
                        <input
                          value={sku.price}
                          onChange={(event) => updateSkuDraft(index, { price: event.target.value.slice(0, 60) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          placeholder="Preço"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <input
                          value={sku.salePrice}
                          onChange={(event) => updateSkuDraft(index, { salePrice: event.target.value.slice(0, 60) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          placeholder="Oferta"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <select
                          value={sku.stockStatus}
                          onChange={(event) => updateSkuDraft(index, { stockStatus: event.target.value as SalesCatalogSku["stockStatus"] })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          style={{ borderColor: "var(--ch-border)" }}
                        >
                          <option value="in_stock">Disponivel</option>
                          <option value="out_of_stock">Esgotado</option>
                          <option value="on_backorder">Encomenda</option>
                        </select>
                        <input
                          value={sku.stockQuantity}
                          onChange={(event) => updateSkuDraft(index, { stockQuantity: digitsOnly(event.target.value, 7) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          inputMode="numeric"
                          placeholder="Qtd."
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <input
                          value={sku.weightGrams}
                          onChange={(event) => updateSkuDraft(index, { weightGrams: digitsOnly(event.target.value, 6) })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          inputMode="numeric"
                          placeholder="Peso g"
                          style={{ borderColor: "var(--ch-border)" }}
                        />
                        <select
                          value={sku.status}
                          onChange={(event) => updateSkuDraft(index, { status: event.target.value as SalesCatalogSkuStatus })}
                          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                          style={{ borderColor: "var(--ch-border)" }}
                        >
                          <option value="active">Ativo</option>
                          <option value="draft">Rascunho</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed px-3 py-4 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                  Sem SKUs manuais. O sistema cria um SKU principal automaticamente ao salvar.
                </p>
              )}
            </div>
              </>
            ) : null}

            {productFormTab === "delivery" ? (
            <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
              <div className="mb-3 flex items-center gap-2">
                <Truck className="h-4 w-4 text-emerald-700" />
                <FieldLabel>Entrega deste item</FieldLabel>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <FieldLabel>Tipo</FieldLabel>
                  <select
                    value={fulfillmentMode}
                    onChange={(event) => setFulfillmentMode(event.target.value as SalesCatalogFulfillmentMode)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="physical">Produto físico</option>
                    <option value="digital">Digital no WhatsApp</option>
                    <option value="service">Serviço / agendamento</option>
                    <option value="subscription">Assinatura / plano</option>
                  </select>
                </label>
                <label className="block">
                  <FieldLabel>Duracao ou prazo</FieldLabel>
                  <input
                    value={serviceDuration}
                    onChange={(event) => setServiceDuration(event.target.value.slice(0, 80))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Ex.: 1 hora, 30 dias, acesso imediato"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[190px_minmax(0,1fr)]">
                <label className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                  <span className="text-slate-600">Precisa agendar</span>
                  <input
                    checked={schedulingRequired}
                    type="checkbox"
                    onChange={(event) => setSchedulingRequired(event.target.checked)}
                  />
                </label>
                <input
                  value={accessInstructions}
                  onChange={(event) => setAccessInstructions(event.target.value.slice(0, 240))}
                  className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Acesso/execucao: link, arquivo, chamada, onboarding, renovacao"
                  style={{ borderColor: "var(--ch-border)" }}
                />
              </div>
              <input
                value={deliveryInstructions}
                onChange={(event) => setDeliveryInstructions(event.target.value.slice(0, 240))}
                className="mt-3 h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                placeholder="Instrucao de entrega: prazo, local, retirada, envio digital, dados necessarios"
                style={{ borderColor: "var(--ch-border)" }}
              />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <FieldLabel>Peso</FieldLabel>
                  <input
                    value={weightGrams}
                    onChange={(event) => setWeightGrams(digitsOnly(event.target.value, 6))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="numeric"
                    placeholder="Gramas"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Frete</FieldLabel>
                  <select
                    value={shippingProfile}
                    onChange={(event) => setShippingProfile(event.target.value as SalesCatalogShippingProfile)}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <option value="default">Tabela por estado</option>
                    <option value="free">Frete grátis</option>
                    <option value="custom">Combinar no atendimento</option>
                  </select>
                </label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <FieldLabel>Comprimento</FieldLabel>
                  <input
                    value={lengthCm}
                    onChange={(event) => setLengthCm(decimalInput(event.target.value, 6))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="decimal"
                    placeholder="cm"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Largura</FieldLabel>
                  <input
                    value={widthCm}
                    onChange={(event) => setWidthCm(decimalInput(event.target.value, 6))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="decimal"
                    placeholder="cm"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
                <label className="block">
                  <FieldLabel>Altura</FieldLabel>
                  <input
                    value={heightCm}
                    onChange={(event) => setHeightCm(decimalInput(event.target.value, 6))}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    inputMode="decimal"
                    placeholder="cm"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>
              </div>
              <label className="mt-3 block">
                <FieldLabel>Observacao de frete</FieldLabel>
                <input
                  value={shippingNotes}
                  onChange={(event) => setShippingNotes(event.target.value.slice(0, 240))}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Ex.: produto fragil, entrega refrigerada, envio em até 2 dias"
                  style={{ borderColor: "var(--ch-border)" }}
                />
              </label>
            </div>
            ) : null}

            {productFormTab === "media" ? (
              <>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
              <label className="block">
                <FieldLabel>Fotos, GIFs, vídeos ou arquivos</FieldLabel>
                <label
                  className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-3 text-center text-sm text-slate-500 transition hover:border-cyan-300/60 hover:text-cyan-200"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  <Upload className="h-4 w-4" />
                  {files.length > 0 ? `${files.length} arquivo(s)` : "Selecionar arquivos"}
                  <input
                    multiple
                    accept="image/*,video/*,.gif,.mp4,.webm,.mov,.pdf,.doc,.docx,.txt,.md,.csv,.json,application/json"
                    className="sr-only"
                    type="file"
                    onChange={handleFiles}
                  />
                </label>
              </label>
              <label className="block">
                <FieldLabel>Status</FieldLabel>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value as SalesCatalogItemStatus)}
                  className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            </div>

            {editingItemId && editingMedia.length > 0 ? (
              <div className="grid gap-2">
                {editingMedia.map((media) => {
                  const coverMediaId = editingMedia.find((entry) => entry.kind === "image")?.id ?? null;
                  const isCover = media.kind === "image" && media.id === coverMediaId;

                  return (
                    <div key={media.id} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                      <span className="flex min-w-0 items-center gap-2 text-slate-600">
                        <MediaIcon media={media} />
                        <span className="truncate">{media.fileName}</span>
                        {isCover ? <NeonBadge tone="green">Capa</NeonBadge> : null}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {media.kind === "image" && !isCover ? (
                          <button
                            type="button"
                            onClick={() => moveEditingMediaToCover(media.id)}
                            className="inline-flex h-7 items-center justify-center rounded-xl border px-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-400/10"
                            style={{ borderColor: "var(--ch-border)" }}
                            title="Usar como capa"
                          >
                            Capa
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setEditingMedia((current) => current.filter((entry) => entry.id !== media.id))}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-100"
                          style={{ borderColor: "var(--ch-border)" }}
                          title="Remover arquivo"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {files.length > 0 ? (
              <div className="grid gap-2">
                {files.map((file, index) => (
                  <div key={`${file.name}-${file.size}-${index}`} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                    <span className="flex min-w-0 items-center gap-2 text-slate-600">
                      <FileIcon contentType={file.type} fileName={file.name} />
                      <span className="truncate">{file.name}</span>
                    </span>
                    <span className="ml-auto shrink-0 text-slate-500">{formatBytes(file.size)}</span>
                    <button
                      type="button"
                      onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-100"
                      style={{ borderColor: "var(--ch-border)" }}
                      title="Remover arquivo"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
              </>
            ) : null}

            <div className={cn("grid gap-2", editingItemId ? "sm:grid-cols-[minmax(0,1fr)_160px]" : "")}>
              <button
                type="button"
                disabled={!canCreate}
                onClick={createItem}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : editingItemId ? <Save className="h-4 w-4" /> : <PackagePlus className="h-4 w-4" />}
                {editingItemId ? "Salvar alterações" : "Cadastrar no catálogo"}
              </button>
              {editingItemId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-400/10 hover:text-slate-100"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  <X className="h-4 w-4" />
                  Cancelar
                </button>
              ) : null}
            </div>
            </div>
          </Panel>
          ) : null}
          {productsSub === "carrinho" ? (
          <SalesCatalogCartIncreasePanel
            className="order-4"
            allProducts={visibleItems}
            companyName={selectedCompany?.name ?? "empresa"}
            products={cartIncreaseProducts}
            settings={settingsDraft.orderBumps}
            activeCount={activeCartIncreaseCount}
            onPatchSettings={updateOrderBumpSettings}
            onRemoveItem={removeCartIncreaseItem}
            onToggleProduct={toggleCartIncreaseProduct}
            onUpdateItem={updateCartIncreaseItem}
          />
          ) : null}
          </>
          ) : (
          <WhatsAppCatalogBridgePanel
            companies={companies}
            companyName={selectedCompany?.name ?? "empresa"}
            canExport={canExportWhatsappCatalog}
            canImport={canImportWhatsappCatalog}
            connectedInstances={connectedWhatsappInstances}
            categoryOptions={configuredCategoryOptions}
            exportItemIds={selectedCatalogExportItems.map((item) => item.id)}
            exporting={exportingWhatsappCatalog}
            importing={importing}
            items={visibleWhatsappCatalogItems}
            importJobs={whatsappCatalogImportJobs}
            jobNotices={catalogImportJobNotices}
            jobPatches={catalogImportPatches}
            loadingImports={loadingCatalogImports}
            cancelingJobId={cancelingCatalogImportId}
            deletingJobId={deletingCatalogImportId}
            publishingJobId={publishingCatalogImportId}
            savingJobId={savingCatalogImportId}
            selectedExportInstanceId={selectedCatalogExportInstance?.id ?? ""}
            selectedImportInstanceId={selectedCatalogImportInstance?.id ?? ""}
            selectedCompanyId={selectedCompanyId}
            onChangeCompany={changeCompany}
            onChangeExportInstance={setSelectedCatalogExportInstanceId}
            onChangeImportInstance={setSelectedCatalogImportInstanceId}
            onChangeImportItem={updateCatalogImportItem}
            onCancelImportJob={cancelCatalogImport}
            onDeleteImportJob={deleteCatalogImport}
            onExport={exportWhatsappCatalog}
            onImport={importWhatsappCatalog}
            onOpenImportMonitor={openCatalogImportMonitor}
            onPublishImportJob={publishCatalogImport}
            onRefreshImportJobs={refreshCatalogImports}
            onSaveImportJobReview={saveCatalogImportReview}
            onToggleExportItem={toggleWhatsappExportItem}
          />
          )}
        </div>

        {activeTab !== "products" || productsSub === "itens" ? (
        <Panel className={activeTab === "products" ? "order-3" : undefined} title="Itens cadastrados" eyebrow={selectedCompany?.name ?? "catalogo"} tone="green" compact>
          {(() => {
            const different = visibleItems.filter(item => item.salesDestination !== suggestedDestination && item.salesDestination !== "external_site").length;
            if (!catalogActivity.label || !different || suggestedDestination === "external_site") return null;
            return (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-cyan-300/10 px-3 py-2 text-sm text-slate-200">
                <span>Sua atividade é {catalogActivity.label.toLocaleLowerCase("pt-BR")}: novos produtos usam &quot;{({ connectyhub_checkout: "Vender no checkout", appointment: "Agendamento", manual_handoff: "Solicitar atendimento" } as Record<string, string>)[suggestedDestination] ?? formatSalesCatalogSalesDestination(suggestedDestination)}&quot;. {different} {different === 1 ? "produto usa" : "produtos usam"} outra ação.</span>
                <button type="button" disabled={applyingDestination} onClick={() => void applyDestinationToAll()} className="rounded-xl border border-cyan-300 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-50">
                  {applyingDestination ? "Aplicando..." : "Aplicar a todos"}
                </button>
              </div>
            );
          })()}
          {visibleItems.length > 0 ? (
            <div className="grid gap-3 xl:grid-cols-2">
              {visibleItems.map((item) => (
                <CatalogItemCard
                  agendaEnabled={agendaActivation.enabled}
                  key={item.id}
                  confirmDelete={confirmDeleteId === item.id}
                  deleting={deletingId === item.id}
                  item={item}
                  visibilityLoading={visibilityId === item.id}
                  onCopy={() => copyTag(item)}
                  onDelete={() => deleteItem(item)}
                  onEdit={() => editItem(item)}
                  onWhatsappVisibility={(visible) => setWhatsappVisibility(item, visible)}
                  confirmWhatsappRemove={confirmWhatsappRemoveId === item.id}
                  onWhatsappRemove={() => removeFromWhatsapp(item)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
              Nenhum item cadastrado para esta empresa.
            </div>
          )}
        </Panel>
        ) : null}
      </div>
      )}

      {categoryIconPicker ? (
        <CategoryIconPickerModal
          categoryName={categoryIconPicker}
          selectedIconId={resolveSalesCatalogCategoryIconId(
            categoryIconPicker,
            settingsDraft.storefront.categoryIcons[categoryIconPicker],
          )}
          onClose={() => setCategoryIconPicker(null)}
          onSelect={(iconId) => {
            updateCategoryIcon(categoryIconPicker, iconId);
            setCategoryIconPicker(null);
          }}
        />
      ) : null}
    </>
  );
}

function CategoryIconPickerModal({
  categoryName,
  selectedIconId,
  onClose,
  onSelect,
}: {
  categoryName: string;
  selectedIconId: SalesCatalogCategoryIconId;
  onClose: () => void;
  onSelect: (iconId: SalesCatalogCategoryIconId) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const filteredIconOptions = useMemo(() => {
    const query = normalizeIconPickerSearch(searchTerm);
    if (!query) return salesCatalogCategoryIconOptions;

    return salesCatalogCategoryIconOptions.filter((option) => (
      normalizeIconPickerSearch(`${option.label} ${option.id}`).includes(query)
    ));
  }, [searchTerm]);

  return (
    <DialogFrame onClose={onClose} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 px-4 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Escolher figurinha da categoria ${categoryName}`}>
      <button className="absolute inset-0 cursor-default" type="button" aria-label="Fechar seletor de figurinha" onClick={onClose} />
      <div className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-slate-950 shadow-2xl shadow-black/40">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <p className="text-sm text-emerald-600">Figurinha da categoria</p>
            <h2 className="mt-1 truncate text-lg font-semibold text-white">{categoryName}</h2>
            <p className="mt-1 text-sm leading-5 text-slate-500">Escolha um icone visual para aparecer na loja publica.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-600 transition hover:bg-white/10 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-white/10 px-4 py-3 sm:px-5">
          <label className="block">
            <span className="sr-only">Buscar figurinha</span>
            <span className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-800" />
              <input
                autoFocus
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Buscar por nome: fitness, pix, entrega..."
                className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-10 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-300/50 focus:bg-white/[0.07]"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-xl text-slate-500 transition hover:bg-white/10 hover:text-white"
                  aria-label="Limpar busca"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </span>
          </label>
          <p className="mt-2 text-sm text-slate-500">{filteredIconOptions.length} figurinhas encontradas</p>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          {filteredIconOptions.length ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
              {filteredIconOptions.map((option) => {
                const active = option.id === selectedIconId;

                return (
                  <button
                    type="button"
                    key={option.id}
                    onClick={() => onSelect(option.id)}
                    className={cn(
                      "group grid min-h-24 place-items-center gap-2 rounded-xl border p-2 text-center transition",
                      active
                        ? "border-emerald-300 bg-emerald-300/15 text-emerald-800 shadow-lg shadow-emerald-950/30"
                        : "border-white/10 bg-white/[0.03] text-slate-600 hover:border-emerald-300/45 hover:bg-emerald-300/10 hover:text-emerald-100",
                    )}
                    aria-pressed={active}
                  >
                    <span className={cn(
                      "grid h-11 w-11 place-items-center rounded-xl transition",
                      active ? "bg-blue-700 text-white" : "bg-white/5 text-emerald-800 group-hover:bg-emerald-300/20",
                    )}>
                      <SalesCatalogCategoryIconGlyph className="h-6 w-6" id={option.id} />
                    </span>
                    <span className="line-clamp-2 text-sm font-semibold leading-3">{option.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid min-h-40 place-items-center rounded-xl border border-dashed border-white/10 bg-white/[0.03] px-4 text-center">
              <div>
                <p className="text-sm font-semibold text-white">Nenhuma figurinha encontrada</p>
                <p className="mt-1 text-sm text-slate-500">Tente buscar por outro nome ou limpe o campo.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </DialogFrame>
  );
}

function SalesCatalogCartIncreasePanel({
  activeCount,
  allProducts,
  className,
  companyName,
  products,
  settings,
  onPatchSettings,
  onRemoveItem,
  onToggleProduct,
  onUpdateItem,
}: {
  activeCount: number;
  allProducts: ClientSalesCatalogItem[];
  className?: string;
  companyName: string;
  products: ClientSalesCatalogItem[];
  settings: SalesCatalogOrderBumpSettings;
  onPatchSettings: (patch: Partial<SalesCatalogOrderBumpSettings>) => void;
  onRemoveItem: (productId: string) => void;
  onToggleProduct: (product: ClientSalesCatalogItem) => void;
  onUpdateItem: (productId: string, patch: Partial<SalesCatalogOrderBumpSettings["items"][number]>) => void;
}) {
  const selectedIds = new Set(settings.items.map((item) => item.productId));
  const selectedItems = settings.items.map((item) => ({
    config: item,
    product: allProducts.find((product) => product.id === item.productId) ?? null,
  }));
  const maxOffers = Math.max(1, Math.min(3, settings.maxOffersPerOrder ?? 1));
  const webSurfaces = settings.webSurfaces ?? ["store", "product", "cart", "checkout", "confirmation"];

  return (
    <Panel
      action={(
        <NeonBadge tone={settings.enabled ? "amber" : "zinc"}>
          {activeCount > 0 ? `${activeCount} ativo(s)` : settings.autoSuggestionsEnabled ? "IA ativa" : "0 ativo(s)"}
        </NeonBadge>
      )}
      className={className}
      title="Aumento de carrinho"
      eyebrow={`${companyName} / produtos`}
      tone="amber"
      compact
    >
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <CartIncreaseSwitch
            checked={settings.enabled}
            label="Ativo"
            description="Libera ofertas antes do pagamento."
            onChange={(checked) => onPatchSettings({ enabled: checked })}
          />
          <CartIncreaseSwitch
            checked={settings.whatsappEnabled}
            label="WhatsApp"
            description="O agente oferece na conversa."
            onChange={(checked) => onPatchSettings({ whatsappEnabled: checked })}
          />
          <CartIncreaseSwitch
            checked={settings.checkoutEnabled}
            label="Checkout"
            description="Reforco opcional na página."
            onChange={(checked) => onPatchSettings({ checkoutEnabled: checked })}
          />
          <CartIncreaseSwitch
            checked={settings.autoSuggestionsEnabled}
            label="Sugestao IA"
            description="Usa catálogo quando não ha regra."
            onChange={(checked) => onPatchSettings({ autoSuggestionsEnabled: checked })}
          />
        </div>

        <label className="block">
          <FieldLabel>Limite por pedido</FieldLabel>
          <input
            value={maxOffers}
            onChange={(event) => onPatchSettings({
              maxOffersPerOrder: clampNumber(parseOptionalNumber(event.target.value) ?? 1, 1, 3),
            })}
            className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            inputMode="numeric"
            max={3}
            min={1}
            type="number"
            style={{ borderColor: "var(--ch-border)" }}
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-2">
          {([{ value: "store", label: "Loja" }, { value: "product", label: "Página de produto" }, { value: "cart", label: "Carrinho" }, { value: "confirmation", label: "Após a compra" }] as const).map(surface => (
            <CartIncreaseSwitch key={surface.value} checked={webSurfaces.includes(surface.value)} label={surface.label} description="Exibe ofertas elegíveis e respeita recusas." onChange={checked => onPatchSettings({ webSurfaces: checked ? [...new Set([...webSurfaces, surface.value])] : webSurfaces.filter(value => value !== surface.value) })} />
          ))}
        </div>

        <div>
          <FieldLabel>Produtos para oferecer</FieldLabel>
          {products.length > 0 ? (
            <div className="mt-2 grid max-h-64 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {products.slice(0, 28).map((product) => {
                const selected = selectedIds.has(product.id);

                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => onToggleProduct(product)}
                    className={cn(
                      "min-h-16 rounded-xl border p-2.5 text-left transition",
                      selected ? "border-amber-200 bg-amber-300/15" : "hover:bg-amber-300/8",
                    )}
                    style={{ borderColor: selected ? undefined : "var(--ch-border)", background: selected ? undefined : "var(--ch-panel)" }}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{product.title}</span>
                        <span className="mt-1 block truncate text-sm text-slate-500">
                          {product.price ? `R$ ${product.price}` : "sem preço"}{product.category ? ` / ${product.category}` : ""}
                        </span>
                      </span>
                      <span className={cn(
                        "grid h-7 w-7 shrink-0 place-items-center rounded-xl border",
                        selected ? "border-amber-200 bg-amber-300 text-slate-950" : "text-slate-500",
                      )}>
                        {selected ? <CheckCircle2 className="h-3.5 w-3.5" /> : <PackagePlus className="h-3.5 w-3.5" />}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-2 rounded-xl border border-dashed px-3 py-6 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
              Cadastre produtos ativos com preço e checkout ConnectyHub.
            </div>
          )}
        </div>

        {selectedItems.length > 0 ? (
          <div className="grid gap-3">
            {selectedItems.map(({ config, product }) => (
              <div key={config.productId} className="rounded-xl border p-3" style={{ borderColor: "rgba(245, 158, 11, 0.32)", background: "rgba(245, 158, 11, 0.07)" }}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{product?.title ?? config.title ?? "Produto selecionado"}</p>
                    <p className="mt-0.5 truncate text-sm text-slate-500">{product?.price ? `R$ ${product.price}` : "preço pendente"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 rounded-xl border px-2 py-1 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                      <input
                        checked={config.active}
                        type="checkbox"
                        onChange={(event) => onUpdateItem(config.productId, { active: event.target.checked })}
                      />
                      Ativa
                    </label>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(config.productId)}
                      className="grid h-8 w-8 place-items-center rounded-xl border text-rose-500 transition hover:bg-rose-500/10"
                      style={{ borderColor: "var(--ch-border)" }}
                      title="Remover"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid gap-2">
                  <label className="block text-sm text-slate-500">Oferecer quando houver este produto
                    <select value={config.triggerProductId ?? ""} onChange={event => onUpdateItem(config.productId, { triggerProductId: event.target.value || null })} className="mt-1 h-10 w-full rounded-xl border bg-transparent px-3 text-sm" style={{ borderColor: "var(--ch-border)" }}>
                      <option value="">Qualquer produto</option>{allProducts.filter(item => item.id !== config.productId).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                    </select>
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block text-sm text-slate-500">Categoria do produto principal<input value={config.triggerCategory ?? ""} onChange={event => onUpdateItem(config.productId, { triggerCategory: event.target.value.slice(0, 100) || null })} placeholder="Qualquer categoria" className="mt-1 h-10 w-full rounded-xl border bg-transparent px-3 text-sm" style={{ borderColor: "var(--ch-border)" }} /></label>
                    <label className="block text-sm text-slate-500">Subtotal mínimo (R$)<input type="number" min={0} step="0.01" value={config.minimumSubtotal ?? ""} onChange={event => onUpdateItem(config.productId, { minimumSubtotal: parseOptionalNumber(event.target.value) })} placeholder="Sem mínimo" className="mt-1 h-10 w-full rounded-xl border bg-transparent px-3 text-sm" style={{ borderColor: "var(--ch-border)" }} /></label>
                  </div>
                  <input
                    value={config.badge ?? ""}
                    onChange={(event) => onUpdateItem(config.productId, { badge: event.target.value.slice(0, 32) })}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Selo: leve junto, combina com seu pedido"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <input
                    value={config.title ?? ""}
                    onChange={(event) => onUpdateItem(config.productId, { title: event.target.value.slice(0, 80) })}
                    className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Titulo da oferta"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <textarea
                    value={config.triggerText ?? ""}
                    onChange={(event) => onUpdateItem(config.productId, { triggerText: event.target.value.slice(0, 220) })}
                    className="min-h-16 resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Quando oferecer: ex. pizza sem bebida, produto de emagrecimento sem suplemento, compra acima de R$ 100"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                  <textarea
                    value={config.description ?? ""}
                    onChange={(event) => onUpdateItem(config.productId, { description: event.target.value.slice(0, 180) })}
                    className="min-h-16 resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Argumento curto para o agente"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

function CartIncreaseSwitch({
  checked,
  description,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-16 items-start gap-2 rounded-xl border p-2.5 text-left transition",
        checked ? "border-amber-200 bg-amber-300/15" : "hover:bg-slate-900/[0.025]",
      )}
      style={{ borderColor: checked ? undefined : "var(--ch-border)" }}
    >
      <span className={cn(
        "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border",
        checked ? "border-amber-200 bg-amber-300 text-slate-950" : "text-slate-500",
      )}>
        {checked ? <CheckCircle2 className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold" style={{ color: "var(--ch-text)" }}>{label}</span>
        <span className="mt-1 block text-sm leading-4 text-slate-500">{description}</span>
      </span>
    </button>
  );
}

function WhatsAppCatalogBridgePanel({
  canExport,
  canImport,
  className,
  companies,
  companyName,
  connectedInstances,
  categoryOptions,
  exportItemIds,
  exporting,
  importing,
  items,
  importJobs,
  jobNotices,
  jobPatches,
  loadingImports,
  cancelingJobId,
  deletingJobId,
  publishingJobId,
  savingJobId,
  selectedCompanyId,
  selectedExportInstanceId,
  selectedImportInstanceId,
  onChangeCompany,
  onChangeExportInstance,
  onChangeImportInstance,
  onChangeImportItem,
  onCancelImportJob,
  onDeleteImportJob,
  onExport,
  onImport,
  onOpenImportMonitor,
  onPublishImportJob,
  onRefreshImportJobs,
  onSaveImportJobReview,
  onToggleExportItem,
}: {
  canExport: boolean;
  canImport: boolean;
  className?: string;
  companies: ClientCompany[];
  companyName: string;
  connectedInstances: ClientSalesCatalogWhatsappInstance[];
  categoryOptions: string[];
  exportItemIds: string[];
  exporting: boolean;
  importing: boolean;
  items: ClientSalesCatalogItem[];
  importJobs: ClientSalesCatalogImportJob[];
  jobNotices: Record<string, Notice>;
  jobPatches: CatalogImportPatchMap;
  loadingImports: boolean;
  cancelingJobId: string | null;
  deletingJobId: string | null;
  publishingJobId: string | null;
  savingJobId: string | null;
  selectedCompanyId: string;
  selectedExportInstanceId: string;
  selectedImportInstanceId: string;
  onChangeCompany: (companyId: string) => void;
  onChangeExportInstance: (instanceId: string) => void;
  onChangeImportInstance: (instanceId: string) => void;
  onChangeImportItem: (itemId: string, patch: Omit<SalesCatalogImportItemPatch, "id">) => void;
  onCancelImportJob: (job: ClientSalesCatalogImportJob) => void;
  onDeleteImportJob: (job: ClientSalesCatalogImportJob) => void;
  onExport: () => void;
  onImport: () => void;
  onOpenImportMonitor: (job: ClientSalesCatalogImportJob) => void;
  onPublishImportJob: (job: ClientSalesCatalogImportJob) => void;
  onRefreshImportJobs: () => void;
  onSaveImportJobReview: (job: ClientSalesCatalogImportJob) => void;
  onToggleExportItem: (itemId: string) => void;
}) {
  const exportIds = new Set(exportItemIds);
  const exportableItems = items.filter((item) => item.status !== "archived");
  const selectedExportInstance = connectedInstances.find((instance) => instance.id === selectedExportInstanceId) ?? null;

  return (
    <Panel className={className} title="Sincronizar com WhatsApp" eyebrow={`${companyName} / opcional`} tone="violet" compact collapsible>
      <div className="space-y-3">
        <div className="rounded-xl border border-violet-300/25 bg-violet-400/10 px-3 py-2 text-sm leading-5 text-slate-600">
          <p className="font-semibold text-slate-900">Esta área é somente para catálogo nativo do WhatsApp.</p>
          <p className="mt-1">
            Produtos cadastrados no catálogo da empresa já seguem a regra de agentes escolhida em cada item.
            Use aqui apenas para trazer produtos que já existem no WhatsApp do agente.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className={companies.length > 1 ? "block" : "hidden"}>
            <FieldLabel>Empresa</FieldLabel>
            <select
              value={selectedCompanyId}
              onChange={(event) => onChangeCompany(event.target.value)}
              className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <FieldLabel>Importar do WhatsApp</FieldLabel>
            <select
              value={selectedImportInstanceId}
              onChange={(event) => onChangeImportInstance(event.target.value)}
              disabled={connectedInstances.length === 0}
              className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {connectedInstances.length > 0 ? (
                connectedInstances.map((instance) => (
                  <option key={instance.id} value={instance.id}>{instance.label}</option>
                ))
              ) : (
                <option value="">Nenhuma instância conectada</option>
              )}
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={!canImport}
          onClick={onImport}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ borderColor: "var(--ch-border)" }}
        >
          {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Trazer produtos do WhatsApp
        </button>

        {categoryOptions.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-300/10 px-3 py-2 text-sm leading-5 text-amber-900">
            Cadastre e salve as categorias do catálogo antes de sincronizar. Depois da busca no WhatsApp, cada produto precisa receber uma categoria antes de publicar.
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-300/10 px-3 py-2 text-sm leading-5 text-emerald-900">
            Categorias disponiveis: {categoryOptions.join(", ")}. A sincronizacao cria uma previa; nenhum produto entra na loja antes da revisao.
          </div>
        )}

        <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-slate-500">revisão whatsapp</p>
              <p className="mt-1 text-sm text-slate-500">{importJobs.length} sincronizacao(oes) recentes</p>
            </div>
            <button
              type="button"
              disabled={loadingImports}
              onClick={onRefreshImportJobs}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100 disabled:opacity-50"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {loadingImports ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Atualizar
            </button>
          </div>

          {importJobs.length > 0 ? (
            <div className="mt-3 grid max-h-[760px] gap-3 overflow-y-auto pr-1">
              {importJobs.map((job) => (
                <CatalogImportJobCard
                  key={job.id}
                  job={job}
                  canceling={cancelingJobId === job.id}
                  categoryOptions={categoryOptions}
                  deleting={deletingJobId === job.id}
                  hasChanges={job.items.some((item) => Boolean(jobPatches[item.id]))}
                  notice={jobNotices[job.id] ?? null}
                  publishing={publishingJobId === job.id}
                  saving={savingJobId === job.id}
                  onChangeItem={onChangeImportItem}
                  onCancel={() => onCancelImportJob(job)}
                  onDelete={() => onDeleteImportJob(job)}
                  onOpenMonitor={() => onOpenImportMonitor(job)}
                  onPublish={() => onPublishImportJob(job)}
                  onSaveReview={() => onSaveImportJobReview(job)}
                />
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed px-4 py-6 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
              Depois de sincronizar, os produtos do WhatsApp aparecem aqui para escolher categoria, revisar duplicidades e publicar.
            </div>
          )}
        </div>

        <div className="grid gap-3 rounded-xl border p-3 lg:grid-cols-[minmax(220px,0.48fr)_minmax(0,1fr)]" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
          <div className="space-y-3">
            <label className="block">
              <FieldLabel>Vincular a agente</FieldLabel>
              <select
                value={selectedExportInstanceId}
                onChange={(event) => onChangeExportInstance(event.target.value)}
                disabled={connectedInstances.length === 0}
                className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                style={{ borderColor: "var(--ch-border)" }}
              >
                {connectedInstances.length > 0 ? (
                  connectedInstances.map((instance) => (
                    <option key={instance.id} value={instance.id}>{instance.label}</option>
                  ))
                ) : (
                  <option value="">Nenhuma instância conectada</option>
                )}
              </select>
            </label>
            <MiniStat label="produtos WhatsApp" value={exportableItems.length.toString()} />
            <button
              type="button"
              disabled={!canExport}
              onClick={onExport}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold text-violet-100 transition hover:bg-violet-400/10 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudDownload className="h-4 w-4" />}
              Vincular produtos do WhatsApp
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border" style={{ borderColor: "var(--ch-border)" }}>
            {exportableItems.length > 0 ? (
              <div className="divide-y" style={{ borderColor: "var(--ch-border)" }}>
                {exportableItems.map((item) => {
                  const checked = exportIds.has(item.id);
                  const assignedToSelected = Boolean(
                    selectedExportInstance
                    && (
                      item.assignedWhatsappInstanceIds.includes(selectedExportInstance.id)
                      || (selectedExportInstance.agentId ? item.assignedAgentIds.includes(selectedExportInstance.agentId) : false)
                    ),
                  );

                  return (
                    <label key={item.id} className="grid cursor-pointer grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-sm transition hover:bg-cyan-400/5">
                      <input
                        checked={checked}
                        type="checkbox"
                        onChange={() => onToggleExportItem(item.id)}
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-slate-200">{item.title}</span>
                        <span className="block truncate text-sm text-slate-500">{item.price ? `${item.price} ${item.currency}` : item.category ?? item.tag}</span>
                      </span>
                      {assignedToSelected ? <NeonBadge tone="green">vinculado</NeonBadge> : null}
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="px-3 py-8 text-center text-sm text-slate-500">
                Nenhum produto do WhatsApp sincronizado. Clique em &quot;Trazer produtos do WhatsApp&quot; apenas se esse numero ja tiver catalogo nativo no WhatsApp.
              </div>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function SalesCatalogImportPanel({
  companies,
  companyName,
  connectedInstances,
  creating,
  categoryOptions,
  defaultDestination,
  files,
  jobs,
  jobNotices,
  jobPatches,
  loading,
  cancelingJobId,
  deletingJobId,
  publishingJobId,
  savingJobId,
  selectedAgentScopeId,
  selectedCompanyId,
  sourceKind,
  sourcePlatform,
  sourceText,
  targetMode,
  title,
  onChangeAgentScope,
  onChangeCompany,
  onChangeFiles,
  onChangeItem,
  onChangeSourcePlatform,
  onChangeSourceText,
  onChangeTargetMode,
  onChangeTitle,
  onCancel,
  onCreate,
  onDelete,
  onOpenMonitor,
  onPublish,
  onRefresh,
  onSaveReview,
}: {
  companies: ClientCompany[];
  companyName: string;
  connectedInstances: ClientSalesCatalogWhatsappInstance[];
  creating: boolean;
  categoryOptions: string[];
  defaultDestination: SalesCatalogImportDestination;
  files: File[];
  jobs: ClientSalesCatalogImportJob[];
  jobNotices: Record<string, Notice>;
  jobPatches: CatalogImportPatchMap;
  loading: boolean;
  cancelingJobId: string | null;
  deletingJobId: string | null;
  publishingJobId: string | null;
  savingJobId: string | null;
  selectedAgentScopeId: string;
  selectedCompanyId: string;
  sourceKind: SalesCatalogImportSourceKind;
  sourcePlatform: SalesCatalogImportPlatform;
  sourceText: string;
  targetMode: SalesCatalogImportTargetMode;
  title: string;
  onChangeAgentScope: (instanceId: string) => void;
  onChangeCompany: (companyId: string) => void;
  onChangeFiles: (event: ChangeEvent<HTMLInputElement>) => void;
  onChangeItem: (itemId: string, patch: Omit<SalesCatalogImportItemPatch, "id">) => void;
  onChangeSourcePlatform: (value: SalesCatalogImportPlatform) => void;
  onChangeSourceText: (value: string) => void;
  onChangeTargetMode: (value: SalesCatalogImportTargetMode) => void;
  onChangeTitle: (value: string) => void;
  onCancel: (job: ClientSalesCatalogImportJob) => void;
  onCreate: () => void;
  onDelete: (job: ClientSalesCatalogImportJob) => void;
  onOpenMonitor: (job: ClientSalesCatalogImportJob) => void;
  onPublish: (job: ClientSalesCatalogImportJob) => void;
  onRefresh: () => void;
  onSaveReview: (job: ClientSalesCatalogImportJob) => void;
}) {
  const hasInput = files.length > 0;
  const canCreate = hasInput && !creating;
  const selectedPlatform = getCatalogImportPlatformOption(sourcePlatform);
  const platformNotice = getCatalogImportPlatformNotice(sourcePlatform, sourceKind);
  const destinationNotice = getImportDestinationNotice(targetMode, defaultDestination);

  return (
    <Panel id="sales-catalog-ai-importer" title="Importador IA" eyebrow={companyName} tone="green" compact>
      <div className="space-y-3">
        <div className="grid gap-2 lg:grid-cols-2">
          <label className="block">
            <FieldLabel>Empresa de destino</FieldLabel>
            <select
              value={selectedCompanyId}
              onChange={(event) => onChangeCompany(event.target.value)}
              className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}</option>
              ))}
            </select>
            <p className="mt-1 text-sm leading-4 text-slate-500">Os produtos entram no catálogo desta empresa.</p>
          </label>

          <label className="block">
            <FieldLabel>Agentes que vendem</FieldLabel>
            <select
              value={selectedAgentScopeId}
              onChange={(event) => onChangeAgentScope(event.target.value)}
              className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              style={{ borderColor: "var(--ch-border)" }}
            >
              <option value="">Todos os agentes da empresa</option>
              {connectedInstances.map((instance) => (
                <option key={instance.id} value={instance.id}>{instance.label}</option>
              ))}
            </select>
            <p className="mt-1 text-sm leading-4 text-slate-500">
              Deixe em todos para qualquer agente da empresa vender; escolha um agente para restringir.
            </p>
          </label>
        </div>

        <div className="grid gap-2 lg:grid-cols-[1.2fr_0.7fr_1fr]">
          <label className="block">
            <FieldLabel>Plataforma</FieldLabel>
            <select
              value={sourcePlatform}
              onChange={(event) => onChangeSourcePlatform(event.target.value as SalesCatalogImportPlatform)}
              className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {catalogImportPlatformOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <p className="mt-1 text-sm leading-4 text-slate-500">{selectedPlatform.description}</p>
          </label>
          <label className="block">
            <FieldLabel>Arquivo esperado</FieldLabel>
            <div
              className="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-sm"
              style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}
            >
              <span className="font-semibold text-slate-200">{selectedPlatform.fileTypeLabel}</span>
              <NeonBadge tone="cyan">{formatImportSourceKind(sourceKind)}</NeonBadge>
            </div>
            <p className="mt-1 text-sm leading-4 text-slate-500">{selectedPlatform.fileExample}</p>
          </label>
          <label className="block">
            <FieldLabel>Titulo</FieldLabel>
            <input
              value={title}
              onChange={(event) => onChangeTitle(event.target.value.slice(0, 140))}
              className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              placeholder="Cardápio, catálogo ou lista de produtos"
              style={{ borderColor: "var(--ch-border)" }}
            />
          </label>
        </div>

        <div className="rounded-xl border px-3 py-2 text-sm leading-5" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
          <p className="font-semibold text-slate-200">{platformNotice.title}</p>
          <p className="mt-1 text-slate-500">{platformNotice.description}</p>
        </div>

        <div className="grid gap-2">
          <FieldLabel>Destino da venda</FieldLabel>
          <div className="grid gap-1.5 sm:grid-cols-2">
            <ImportChoiceButton
              active={targetMode === "connectyhub_checkout"}
              icon={CreditCard}
              label="Vender na CH"
              onClick={() => onChangeTargetMode("connectyhub_checkout")}
            />
            <ImportChoiceButton
              active={targetMode === "external_site"}
              icon={ExternalLink}
              label="Manter link"
              onClick={() => onChangeTargetMode("external_site")}
            />
          </div>
          <div className="rounded-xl border px-3 py-2 text-sm leading-5" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
            <p className="font-semibold text-slate-600">{destinationNotice.title}</p>
            <p className="mt-1 text-slate-500">{destinationNotice.description}</p>
          </div>
        </div>

        <label className="block">
          <FieldLabel>Observações opcionais</FieldLabel>
          <textarea
            value={sourceText}
            onChange={(event) => onChangeSourceText(event.target.value.slice(0, 60000))}
            className="min-h-28 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            placeholder="Use apenas para orientar a leitura do arquivo, como regras de frete, categorias ou observacoes comerciais."
            style={{ borderColor: "var(--ch-border)" }}
          />
        </label>

        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10" style={{ borderColor: "var(--ch-border)" }}>
          <Upload className="h-4 w-4" />
          {files.length > 0 ? `${files.length} arquivo(s)` : "Anexar arquivo, cardápio ou foto"}
          <input
            type="file"
            multiple
            accept={selectedPlatform.accept}
            className="sr-only"
            onChange={onChangeFiles}
          />
        </label>

        {files.length > 0 ? (
          <div className="grid gap-1.5">
            {files.map((file, index) => (
              <div key={`${file.name}-${index}`} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
                <span className="flex min-w-0 items-center gap-2 text-slate-600">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span className="truncate">{file.name}</span>
                </span>
                <span className="shrink-0 text-slate-500">{formatFileSize(file.size)}</span>
              </div>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          disabled={!canCreate}
          onClick={onCreate}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
          Importar com IA
        </button>

        <div className="flex items-center justify-between gap-3 pt-2">
          <div className="min-w-0">
            <p className="text-sm text-slate-500">importacoes</p>
            <p className="mt-1 text-sm text-slate-500">{jobs.length} job(s) recentes</p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100 disabled:opacity-50"
            style={{ borderColor: "var(--ch-border)" }}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Atualizar
          </button>
        </div>

        {jobs.length > 0 ? (
          <div className="grid max-h-[760px] gap-3 overflow-y-auto pr-1">
            {jobs.map((job) => (
              <CatalogImportJobCard
                key={job.id}
                job={job}
                canceling={cancelingJobId === job.id}
                deleting={deletingJobId === job.id}
                hasChanges={job.items.some((item) => Boolean(jobPatches[item.id]))}
                publishing={publishingJobId === job.id}
                saving={savingJobId === job.id}
                notice={jobNotices[job.id] ?? null}
                categoryOptions={categoryOptions}
                onChangeItem={onChangeItem}
                onCancel={() => onCancel(job)}
                onDelete={() => onDelete(job)}
                onOpenMonitor={() => onOpenMonitor(job)}
                onPublish={() => onPublish(job)}
                onSaveReview={() => onSaveReview(job)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
            Nenhuma importação criada para esta empresa.
          </div>
        )}
      </div>
    </Panel>
  );
}

function ImportChoiceButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 min-w-0 items-center justify-center gap-2 rounded-xl border px-2 text-sm font-semibold transition",
        active ? "border-emerald-200 bg-emerald-300/15 text-emerald-800" : "text-slate-500 hover:bg-emerald-400/10 hover:text-emerald-100",
      )}
      style={{ borderColor: active ? undefined : "var(--ch-border)" }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function DuplicateActionButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 min-w-0 items-center justify-center gap-2 rounded-xl border px-2 text-sm font-semibold transition",
        active ? "border-amber-200 bg-amber-300/20 text-amber-900" : "text-slate-600 hover:bg-amber-400/10 hover:text-amber-900",
      )}
      style={{ borderColor: active ? undefined : "var(--ch-border)" }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function CatalogImportProgressModal({
  job,
  canceling,
  loading,
  monitor,
  onCancel,
  onClose,
  onReview,
  onRefresh,
}: {
  job: ClientSalesCatalogImportJob | null;
  canceling: boolean;
  loading: boolean;
  monitor: CatalogImportMonitorState;
  onCancel: (job: ClientSalesCatalogImportJob) => void;
  onClose: () => void;
  onReview: (job: ClientSalesCatalogImportJob) => void;
  onRefresh: () => void;
}) {
  const canceled = job ? isCatalogImportJobCanceled(job) : false;
  const officialItems = canceled ? [] : job?.items.map(mapImportItemToPreviewItem) ?? [];
  const visiblePreviewItems = monitor.previewItems.slice(0, Math.max(0, monitor.visiblePreviewCount));
  const visibleItems = canceled ? [] : officialItems.length > 0 ? officialItems : visiblePreviewItems;
  const active = job ? isCatalogImportJobActive(job) : monitor.status === "preparing" || monitor.status === "uploading";
  const canReview = Boolean(job && !active && !canceled && job.items.some(isCatalogImportItemPendingReview));
  const progress = job ? getCatalogImportJobProgress(job) : getCatalogImportMonitorProgress(monitor);
  const statusLabel = job ? formatCatalogImportJobStatus(job) : formatCatalogImportMonitorStatus(monitor.status);
  const message = job ? getCatalogImportMonitorMessage(job) : monitor.message;
  const errorMessage = job?.errorMessage ?? monitor.errorMessage;
  const itemCount = job?.items.length ?? monitor.previewItems.length;
  const imageCount = job?.items.reduce((count, item) => count + (item.imageUrls?.length ?? (item.imageUrl ? 1 : 0)), 0)
    ?? monitor.previewItems.filter((item) => item.imageUrl).length;
  const whatsappImport = (job?.sourcePlatform ?? monitor.sourcePlatform) === "whatsapp_catalog";
  const activityItems = job?.events.length
    ? job.events.slice(0, 6)
    : [{
      id: "local-monitor",
      jobId: null,
      companyId: "",
      level: errorMessage ? "error" : "info",
      eventType: "sales_catalog_import.local_monitor",
      title: active ? "Sincronização iniciada" : statusLabel,
      summary: errorMessage ?? monitor.message,
      createdAt: null,
    } satisfies ClientSalesCatalogImportEvent];

  return (
    <DialogFrame onClose={loading ? () => undefined : onClose} aria-label="Importação do catálogo" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-blue-500">
              {whatsappImport ? "Sincronização WhatsApp" : "Importação com IA"}
            </p>
            <h3 className="mt-1 truncate text-xl font-semibold text-slate-950">{monitor.title}</h3>
            <p className="mt-1 text-sm text-slate-500">{canReview ? "Próximo passo: revise as categorias, os preços e as fotos antes de publicar." : message}</p>
          </div>
          <div className="flex items-center gap-2">
            {canReview && job ? (
              <button
                type="button"
                disabled={loading || canceling}
                onClick={() => onReview(job)}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                <PencilLine className="h-4 w-4" />
                Revisar produtos
              </button>
            ) : (
              <NeonBadge tone={job ? catalogImportJobStatusTone(job) : monitor.status === "failed" ? "rose" : active ? "cyan" : "green"}>
                {statusLabel}
              </NeonBadge>
            )}
            {job && canCancelCatalogImportJob(job) ? (
              <button
                type="button"
                disabled={canceling || loading}
                onClick={() => onCancel(job)}
                className="inline-flex min-h-9 items-center gap-2 rounded-full border border-rose-200 px-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
              >
                {canceling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                Cancelar
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-950"
              aria-label="Fechar acompanhamento da importação"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-4 p-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-slate-500">progresso</span>
                {active || loading ? <Loader2 className="h-4 w-4 animate-spin text-blue-500" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-700",
                    job
                      ? job.status === "failed" && !isCatalogImportJobCanceled(job) ? "bg-rose-500" : "bg-blue-500"
                      : monitor.status === "failed" ? "bg-rose-500" : "bg-blue-500",
                  )}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-3 text-2xl font-semibold text-slate-950">{progress}%</p>
              <p className="text-xs text-slate-500">
                {canceled
                  ? "Importação encerrada pelo usuário."
                  : errorMessage
                  ? "Consulta encerrada com erro."
                  : officialItems.length > 0
                  ? "Produtos oficiais carregados do banco."
                  : whatsappImport
                  ? "Aguardando retorno do provedor WhatsApp."
                  : "Pre-visualizacao do arquivo enquanto a IA processa."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <MiniStat label="itens" value={String(itemCount)} />
              <MiniStat label="imagens" value={String(imageCount)} />
            </div>

            {errorMessage ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errorMessage}
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-500">atividade</p>
              <div className="mt-3 grid gap-2">
                {activityItems.map((event) => (
                  <div key={event.id} className="grid grid-cols-[10px_minmax(0,1fr)] gap-2">
                    <span
                      className={cn(
                        "mt-1.5 h-2.5 w-2.5 rounded-full",
                        event.level === "error" ? "bg-rose-500" : event.level === "warning" ? "bg-amber-400" : "bg-blue-500",
                      )}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{event.title}</p>
                      {event.summary ? <p className="mt-0.5 line-clamp-2 text-sm leading-4 text-slate-500">{event.summary}</p> : null}
                      {event.createdAt ? <p className="mt-1 text-sm text-slate-500">{formatDateTime(event.createdAt)}</p> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Atualizar leitura
            </button>
          </div>

          <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-500">produtos encontrados</p>
                <p className="text-xs text-slate-500">{formatImportPlatform(monitor.sourcePlatform)} / {formatImportSourceKind(monitor.sourceKind)}</p>
              </div>
              {active ? <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_18px_rgba(24,119,242,0.8)]" /> : null}
            </div>

            <div className="p-3">
              {canceled ? (
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-900">Importação cancelada</p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Os produtos encontrados ficaram ocultos da revisão e não serao publicados.
                  </p>
                </div>
              ) : visibleItems.length > 0 ? (
                <div className="grid gap-2">
                  {visibleItems.map((item, index) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
                    >
                      <div className="relative inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded bg-blue-50 text-blue-600">
                        {item.imageUrl ? <Image src={item.imageUrl} alt={`Capa de ${item.title}`} fill sizes="32px" className="object-cover" unoptimized /> : <PackagePlus className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-950">{index + 1}. {item.title}</p>
                        <p className="truncate text-xs text-slate-500">{item.detail}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {item.price ? <span className="text-xs font-semibold text-slate-900">{item.price}</span> : null}
                        <ImportPreviewStatusDot status={item.status} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid gap-2">
                  {errorMessage ? (
                    <div className="rounded-xl border border-rose-100 bg-white px-4 py-5 text-center">
                      <p className="text-sm font-semibold text-slate-900">Nenhuma página retornada pela WiseApp</p>
                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        A importação parou antes de receber produtos. Veja o histórico de atividade para confirmar o retorno do provedor.
                      </p>
                    </div>
                  ) : whatsappImport ? (
                    <div className="rounded-xl border border-blue-100 bg-white px-4 py-5 text-center">
                      <p className="text-sm font-semibold text-slate-900">Aguardando produtos do WhatsApp</p>
                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        Assim que uma página retornar, o histórico acima será atualizado. Quando a busca terminar, os imoveis aparecem aqui para receber categoria.
                      </p>
                    </div>
                  ) : null}
                  {errorMessage
                    ? null
                    : Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="h-14 animate-pulse rounded-xl bg-white" />
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DialogFrame>
  );
}

function ImportPreviewStatusDot({ status }: { status: CatalogImportPreviewItemStatus }) {
  const tone = status === "failed"
    ? "bg-rose-500"
    : status === "warning"
      ? "bg-amber-400"
      : status === "ready"
        ? "bg-emerald-500"
        : "bg-cyan-500";

  return <span className={cn("h-2.5 w-2.5 rounded-full", tone)} />;
}

function isWhatsappCatalogImportJob(job: Pick<ClientSalesCatalogImportJob, "sourcePlatform">) {
  return job.sourcePlatform === "whatsapp_catalog";
}

function countWhatsappImportItemsMissingCategory(
  job: Pick<ClientSalesCatalogImportJob, "sourcePlatform">,
  items: ClientSalesCatalogImportItem[],
  categoryOptions: string[],
) {
  if (!isWhatsappCatalogImportJob(job)) return 0;

  const categoryKeys = new Set(categoryOptions.map(normalizeHomeCategoryKey));
  if (categoryKeys.size === 0) return items.filter((item) => item.duplicateAction !== "skip").length;

  return items.filter((item) => (
    item.duplicateAction !== "skip"
    && !categoryKeys.has(normalizeHomeCategoryKey(item.category ?? ""))
  )).length;
}

function CatalogImportJobCard({
  job,
  canceling,
  categoryOptions,
  deleting,
  hasChanges,
  notice,
  publishing,
  saving,
  onChangeItem,
  onCancel,
  onDelete,
  onOpenMonitor,
  onPublish,
  onSaveReview,
}: {
  job: ClientSalesCatalogImportJob;
  canceling: boolean;
  categoryOptions: string[];
  deleting: boolean;
  hasChanges: boolean;
  notice: Notice | null;
  publishing: boolean;
  saving: boolean;
  onChangeItem: (itemId: string, patch: Omit<SalesCatalogImportItemPatch, "id">) => void;
  onCancel: () => void;
  onDelete: () => void;
  onOpenMonitor: () => void;
  onPublish: () => void;
  onSaveReview: () => void;
}) {
  const canceled = isCatalogImportJobCanceled(job);
  const pendingItems = canceled ? [] : job.items.filter(isCatalogImportItemPendingReview);
  const missingCategoryCount = countWhatsappImportItemsMissingCategory(job, pendingItems, categoryOptions);
  const canPublish = pendingItems.length > 0 && !publishing && missingCategoryCount === 0;
  const canCancel = canCancelCatalogImportJob(job);
  const active = isCatalogImportJobActive(job);
  const canDelete = !active && !saving && !publishing && !canceling;
  const progress = getCatalogImportJobProgress(job);
  const requiresCategoryReview = isWhatsappCatalogImportJob(job);

  return (
    <div data-import-review-job={job.id} tabIndex={-1} aria-label={`Revisão de ${job.title ?? "produtos importados"}`} className="scroll-mt-6 rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-100">{job.title ?? formatImportPlatform(job.sourcePlatform)}</p>
          <p className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
            {job.createdAt ? <span>{formatDateTime(job.createdAt)}</span> : null}
            <span>{formatImportPlatform(job.sourcePlatform)}</span>
            <span>{formatImportSourceKind(job.sourceKind)}</span>
            <span>{formatImportTargetMode(job.targetMode)}</span>
            <span>{job.assignedAgentIds.length || job.assignedWhatsappInstanceIds.length ? "agente especifico" : "todos os agentes"}</span>
            {job.inputUrl ? <span className="max-w-[190px] truncate">{job.inputUrl}</span> : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {active ? <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" /> : null}
          <NeonBadge tone={catalogImportJobStatusTone(job)}>{formatCatalogImportJobStatus(job)}</NeonBadge>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-5">
        <MiniStat label="importados" value={String(job.items.length)} />
        <MiniStat label="pendentes" value={String(pendingItems.length)} />
        <MiniStat label="externos" value={String(job.items.filter((item) => item.salesDestination === "external_site").length)} />
        <MiniStat label="duplicados" value={String(job.items.filter((item) => item.duplicateCandidates.length > 0).length)} />
        <MiniStat label="imagens" value={String(job.items.reduce((count, item) => count + (item.imageUrls?.length ?? (item.imageUrl ? 1 : 0)), 0))} />
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-700",
            job.status === "failed" && !isCatalogImportJobCanceled(job) ? "bg-rose-500" : active ? "bg-cyan-500" : "bg-emerald-500",
          )}
          style={{ width: `${progress}%` }}
        />
      </div>

      {job.errorMessage ? (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-rose-100">
          {job.errorMessage}
        </div>
      ) : null}

      {job.items.filter(item => item.status === "published" && item.imageImportError).map(item => (
        <p key={item.id} className="mt-2 rounded-xl border border-amber-200 bg-amber-300/10 px-3 py-2 text-sm text-amber-900">
          {item.title}: {item.imageImportError}
        </p>
      ))}

      {requiresCategoryReview && missingCategoryCount > 0 ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-300/10 px-3 py-2 text-sm text-amber-900">
          Escolha uma categoria cadastrada para {missingCategoryCount} produto(s) antes de publicar.
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpenMonitor}
          className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100"
          style={{ borderColor: "var(--ch-border)" }}
        >
          <Eye className="h-3.5 w-3.5" />
          Acompanhar
        </button>
        {!canceled ? (
          <button
            type="button"
            disabled={saving || publishing}
            onClick={onSaveReview}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100 disabled:opacity-50"
            style={{ borderColor: "var(--ch-border)" }}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasChanges ? (
              <Save className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            {hasChanges ? "Salvar alterações" : "Sem alterações"}
          </button>
        ) : null}
        {!canceled && canCancel ? (
          <button
            type="button"
            disabled={canceling || saving || publishing}
            onClick={onCancel}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-rose-300/50 px-3 text-sm font-semibold text-red-700 transition hover:bg-rose-400/10 disabled:opacity-50"
          >
            {canceling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
            Cancelar
          </button>
        ) : null}
        <button
          type="button"
          disabled={!canDelete || deleting}
          onClick={onDelete}
          className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-rose-300/50 px-3 text-sm font-semibold text-red-700 transition hover:bg-rose-400/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          Excluir
        </button>
        {!canceled ? (
          <button
            type="button"
            disabled={!canPublish}
            onClick={onPublish}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-blue-700 px-3 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Publicar
          </button>
        ) : null}
      </div>

      {notice ? (
        <div
          className={cn(
            "mt-3 rounded-xl border px-3 py-2 text-sm",
            notice.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "",
            notice.tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-800" : "",
            notice.tone === "error" ? "border-rose-400/30 bg-red-50 text-red-700" : "",
          )}
        >
          {notice.message}
        </div>
      ) : null}

      {canceled ? (
        <div className="mt-3 rounded-xl border border-slate-300/20 bg-slate-900/20 px-3 py-2 text-sm text-slate-500">
          Importacao cancelada. {job.items.length} item(ns) encontrados foram ocultos da revisao e nao serao publicados.
        </div>
      ) : pendingItems.length > 0 ? (
        <div className="mt-3 grid gap-2">
          <div className="rounded-xl border border-amber-200 bg-amber-300/10 px-3 py-2 text-sm text-amber-900">
            Mostrando somente itens pendentes de revisão. Os produtos já publicados aparecem apenas em Itens cadastrados.
          </div>
          {pendingItems.map((item) => (
            <CatalogImportItemEditor
              key={item.id}
              categoryOptions={categoryOptions}
              categoryRequired={requiresCategoryReview}
              item={item}
              onChange={(patch) => onChangeItem(item.id, patch)}
            />
          ))}
        </div>
      ) : job.items.length > 0 ? (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-300/10 px-3 py-2 text-sm text-emerald-800">
          Produtos publicados. Eles agora aparecem somente em Itens cadastrados.
        </div>
      ) : null}
    </div>
  );
}

function CatalogImportItemEditor({
  categoryOptions,
  categoryRequired = false,
  item,
  onChange,
}: {
  categoryOptions?: string[];
  categoryRequired?: boolean;
  item: ClientSalesCatalogImportItem;
  onChange: (patch: Omit<SalesCatalogImportItemPatch, "id">) => void;
}) {
  const agendaActivation = useAgendaActivation(item.companyId);
  const imageUrls = item.imageUrl
    ? Array.from(new Set([item.imageUrl, ...(item.imageUrls ?? []).filter((url) => url !== item.imageUrl)]))
    : [];
  const canImportImage = imageUrls.length > 0 && item.salesDestination !== "manual_handoff";
  const selectedDuplicateTargetId = item.duplicateTargetItemId ?? item.duplicateCandidates[0]?.itemId ?? "";
  const categoryValue = item.category ?? "";

  function changeDuplicateAction(action: SalesCatalogImportDuplicateAction) {
    onChange({
      duplicateAction: action,
      duplicateTargetItemId: action === "update_existing" || action === "skip"
        ? selectedDuplicateTargetId || item.duplicateCandidates[0]?.itemId || null
        : null,
    });
  }

  function changeCategory(value: string) {
    const category = value.trim().slice(0, 80);
    onChange({
      category: category || null,
      ...(categoryRequired ? { status: category && item.warnings.length === 0 ? "ready" : "draft" } : {}),
    });
  }

  return (
    <div className="rounded-xl border p-2.5" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <NeonBadge tone={importItemStatusTone(item.status)}>{formatImportItemStatus(item.status)}</NeonBadge>
          <NeonBadge tone={importDestinationTone(item.salesDestination)}>{formatImportDestination(item.salesDestination)}</NeonBadge>
          <span className="inline-flex items-center rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
            {Math.round(item.confidence * 100)}%
          </span>
        </div>
        {item.price ? <span className="text-sm font-semibold text-emerald-800">R$ {item.price}</span> : null}
      </div>

      {item.duplicateCandidates.length > 0 ? (
        <div className="mb-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-800">possível duplicidade</p>
              <p className="mt-1 text-sm text-slate-700">
                Encontramos produto parecido no catálogo. Por segurança, a ação inicial é ignorar até você decidir.
              </p>
            </div>
            <NeonBadge tone="amber">{Math.round((item.duplicateCandidates[0]?.score ?? 0) * 100)}%</NeonBadge>
          </div>

          <select
            value={selectedDuplicateTargetId}
            onChange={(event) => onChange({
              duplicateTargetItemId: event.target.value,
              duplicateAction: item.duplicateAction === "create_new" ? "update_existing" : item.duplicateAction,
            })}
            className="mt-2 h-9 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            style={{ borderColor: "var(--ch-border)" }}
          >
            {item.duplicateCandidates.map((candidate) => (
              <option key={candidate.itemId} value={candidate.itemId}>
                {candidate.title}
                {candidate.price ? ` - R$ ${candidate.price}` : ""}
                {candidate.reasons.length ? ` (${candidate.reasons.join(", ")})` : ""}
              </option>
            ))}
          </select>

          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <DuplicateActionButton
              active={item.duplicateAction === "skip"}
              icon={Trash2}
              label="Ignorar"
              onClick={() => changeDuplicateAction("skip")}
            />
            <DuplicateActionButton
              active={item.duplicateAction === "update_existing"}
              icon={RefreshCw}
              label="Atualizar"
              onClick={() => changeDuplicateAction("update_existing")}
            />
            <DuplicateActionButton
              active={item.duplicateAction === "create_new"}
              icon={PackagePlus}
              label="Criar novo"
              onClick={() => changeDuplicateAction("create_new")}
            />
          </div>
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_105px]">
        <input
          value={item.title}
          onChange={(event) => onChange({ title: event.target.value.slice(0, 160) })}
          className="h-10 min-w-0 rounded-xl border bg-transparent px-3 text-sm font-semibold text-slate-100 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          placeholder="Nome do item"
          style={{ borderColor: "var(--ch-border)" }}
        />
        <input
          value={item.price ?? ""}
          onChange={(event) => onChange({ price: event.target.value.slice(0, 60) })}
          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          placeholder="Preço"
          style={{ borderColor: "var(--ch-border)" }}
        />
      </div>

      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <select
          value={item.salesDestination}
          onChange={(event) => {
            const salesDestination = event.target.value as SalesCatalogImportDestination;
            onChange({ salesDestination });
          }}
          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          style={{ borderColor: "var(--ch-border)" }}
        >
          <option value="connectyhub_checkout">Venda na loja</option>
          <option value="appointment" disabled={!agendaActivation.enabled}>Agendamento</option>
          <option value="manual_handoff">Solicitar atendimento</option>
          <option value="external_site">Site externo</option>
        </select>
        <select
          value={item.status}
          onChange={(event) => onChange({ status: event.target.value as ClientSalesCatalogImportItem["status"] })}
          className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          style={{ borderColor: "var(--ch-border)" }}
        >
          <option value="draft">Rascunho</option>
          <option value="ready">Pronto</option>
          <option value="discarded">Ignorar</option>
          <option value="published">Publicado</option>
        </select>
        {categoryOptions && categoryOptions.length > 0 ? (
          <select
            value={categoryValue}
            onChange={(event) => changeCategory(event.target.value)}
            className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <option value="">{categoryRequired ? "Categoria obrigatória" : "Sem categoria"}</option>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        ) : (
          <input
            value={item.category ?? ""}
            disabled={categoryRequired}
            onChange={(event) => onChange({ category: event.target.value.slice(0, 80) })}
            className="h-10 rounded-xl border bg-transparent px-3 text-sm outline-none disabled:cursor-not-allowed disabled:opacity-60 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            placeholder={categoryRequired ? "Cadastre categorias primeiro" : "Categoria"}
            style={{ borderColor: "var(--ch-border)" }}
          />
        )}
      </div>

      {!agendaActivation.enabled ? <AgendaActivationNotice companyId={item.companyId} loading={agendaActivation.loading} /> : null}
      {item.salesDestination === "appointment" ? <AgendaResourceSelect companyId={item.companyId} value={item.fulfillment.agendaResourceId} onChange={value => onChange({ fulfillment: { ...item.fulfillment, agendaResourceId: value || null, schedulingRequired: true } })} /> : null}
      {item.salesDestination === "external_site" ? (
        <label className="mt-2 block">
          <FieldLabel>Link do produto no site externo</FieldLabel>
          <input
            type="url"
            value={item.productUrl ?? ""}
            onChange={(event) => onChange({ productUrl: event.target.value.slice(0, 1000) })}
            className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            placeholder="URL do produto"
            style={{ borderColor: "var(--ch-border)" }}
          />
        </label>
      ) : null}

      {item.imageUrl ? (
        <div className="mt-2 rounded-xl border p-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-700">
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{imageUrls.length === 1 ? "1 foto detectada" : `${imageUrls.length} fotos na galeria`}</span>
            </span>
            {item.imageImportStatus ? (
              <NeonBadge tone={imageImportStatusTone(item.imageImportStatus)}>{formatImageImportStatus(item.imageImportStatus)}</NeonBadge>
            ) : null}
          </div>
          <CatalogImportGallery
            imageUrls={imageUrls}
            title={item.title}
            onChooseCover={(url) => onChange({ imageUrl: url, imageUrls: [url, ...imageUrls.filter((image) => image !== url)] })}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm" style={{ color: "var(--ch-text-muted)" }}>
              Escolha a capa. Ao confirmar, as fotos serao salvas na galeria do produto.
            </span>
            <label
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600",
                canImportImage ? "cursor-pointer hover:bg-cyan-400/10 hover:text-cyan-100" : "cursor-not-allowed opacity-55",
              )}
              style={{ borderColor: "var(--ch-border)" }}
            >
              <input
                type="checkbox"
                checked={canImportImage && item.importExternalImage}
                disabled={!canImportImage}
                onChange={(event) => onChange({ importExternalImage: event.target.checked })}
                className="h-4 w-4 accent-cyan-300"
              />
              Trazer imagens
            </label>
          </div>
          {item.imageImportError ? (
            <p className="mt-2 text-sm text-amber-800">{item.imageImportError}</p>
          ) : null}
        </div>
      ) : null}

      <textarea
        value={item.description ?? ""}
        onChange={(event) => onChange({ description: event.target.value.slice(0, 1400) })}
        className="mt-2 min-h-16 w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
        placeholder="Descrição"
        style={{ borderColor: "var(--ch-border)" }}
      />

      {item.warnings.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {item.warnings.map((warning) => (
            <span key={warning} className="inline-flex max-w-full rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-sm text-amber-100">
              <span className="truncate">{warning}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CheckoutStageOverview({ summary }: { summary: Record<SalesCatalogCheckoutStage, { count: number; amount: number }> }) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
      <CheckoutMetric label="Pagos" value={String(summary.paid.count)} hint={formatCurrency(summary.paid.amount)} tone="green" />
      <CheckoutMetric label="Aguardando" value={String(summary.pending.count)} hint={formatCurrency(summary.pending.amount)} tone="cyan" />
      <CheckoutMetric label="Abandonados" value={String(summary.abandoned.count)} hint={formatCurrency(summary.abandoned.amount)} tone="amber" />
      <CheckoutMetric label="Falhas" value={String(summary.failed.count)} hint={formatCurrency(summary.failed.amount)} tone="rose" />
      <CheckoutMetric label="Cancelados" value={String(summary.cancelled.count)} hint={formatCurrency(summary.cancelled.amount)} tone="zinc" />
      <CheckoutMetric label="Reembolsos" value={String(summary.refunded.count)} hint={formatCurrency(summary.refunded.amount)} tone="violet" />
    </div>
  );
}

function CheckoutMetric({
  hint,
  label,
  tone,
  value,
}: {
  hint: string;
  label: string;
  tone: SalesCatalogTone;
  value: string;
}) {
  const toneStyle = salesCatalogToneStyles[tone];

  return (
    <div
      className="min-w-0 rounded-xl border px-3 py-2.5"
      style={{
        background: `linear-gradient(135deg, rgba(${toneStyle.rgb},0.12), rgba(255,255,255,0.018)), var(--ch-panel)`,
        borderColor: `rgba(${toneStyle.rgb},0.34)`,
      }}
    >
      <p className="truncate text-sm tracking-[0.14em] text-slate-500">{label}</p>
      <p className={cn("mt-1 text-[18px] font-semibold leading-none", toneStyle.text)}>{value}</p>
      <p className="mt-1 truncate text-sm text-slate-500">{hint}</p>
    </div>
  );
}

function CheckoutStageFilterBar({
  className,
  onChange,
  value,
}: {
  className?: string;
  onChange: (value: CheckoutStageFilter) => void;
  value: CheckoutStageFilter;
}) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {checkoutStageFilterOptions.map((option) => {
        const active = value === option.value;

        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition",
              active ? "border-slate-200 bg-cyan-300/15 text-slate-700" : "text-slate-500 hover:bg-cyan-400/10 hover:text-cyan-100",
            )}
            style={{ borderColor: active ? undefined : "var(--ch-border)" }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function CheckoutRecordCard({ record }: { record: SalesCatalogCheckoutRecord }) {
  const itemSummary = record.order.items.length > 0
    ? record.order.items.map((item) => `${item.quantity}x ${item.title}`).join(", ")
    : "Pedido sem item vinculado";
  const checkoutUrl = record.paymentSession?.checkoutUrl ?? null;

  return (
    <div className="rounded-xl border p-3" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-base font-semibold text-slate-100">{record.customerLabel}</p>
            <NeonBadge tone={checkoutStageTone(record.status.stage)}>{record.status.label}</NeonBadge>
          </div>
          <p className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
            {record.customerPhone ? <span>{record.customerPhone}</span> : null}
            <span>Pedido {record.order.id.slice(0, 8)}</span>
            {record.latestAt ? <span>{formatDateTime(record.latestAt)}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <NeonBadge tone={commercialFlowTone(record.order.commercialFlowType)}>{formatCommercialFlowLabel(record.order.commercialFlowType)}</NeonBadge>
          <NeonBadge tone={paymentStatusTone(record.order.paymentStatus)}>{formatSalesCatalogPaymentStatus(record.order.paymentStatus)}</NeonBadge>
          {record.paymentSession ? <NeonBadge tone={paymentSessionTone(record.paymentSession.status)}>{formatSalesCatalogPaymentSessionStatus(record.paymentSession.status)}</NeonBadge> : null}
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_180px]">
        <div className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
          <p className="line-clamp-2 text-sm text-slate-600">{itemSummary}</p>
          <p className="mt-2 text-sm leading-4 text-slate-500">{record.status.description}</p>
          {record.paymentSession?.failureReason ? (
            <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-rose-100">
              {record.paymentSession.failureReason}
            </p>
          ) : null}
        </div>
        <div className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
          <p className="text-sm text-slate-500">Valor</p>
          <p className="mt-1 text-[18px] font-semibold text-slate-700">{formatCurrency(record.amount)}</p>
          <p className="mt-1 text-sm leading-4 text-slate-500">
            {record.status.stage === "abandoned" ? `Parado ha mais de ${record.abandonedMinutes} min.` : record.paymentSession ? "Checkout rastreado" : "Sem sessão de checkout"}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {checkoutUrl ? (
          <>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(checkoutUrl)}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
              style={{ borderColor: "var(--ch-border)" }}
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar checkout
            </button>
            <a
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100"
              href={checkoutUrl}
              rel="noreferrer"
              target="_blank"
              style={{ borderColor: "var(--ch-border)" }}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir checkout
            </a>
          </>
        ) : null}
        {record.order.leadId ? (
          <Link
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-400/10"
            href="/dashboard/atendimento"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            Ver lead
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function OrderCard({
  order,
  paymentSession,
  paymentLoading,
  updating,
  onCreatePayment,
  onUpdate,
}: {
  order: ClientSalesCatalogOrder;
  paymentSession: ClientSalesCatalogPaymentSession | null;
  paymentLoading: boolean;
  updating: boolean;
  onCreatePayment: () => void;
  onUpdate: (patch: Partial<Pick<ClientSalesCatalogOrder, "status" | "paymentStatus" | "fulfillmentStatus">> & { paymentVerificationReference?: string }) => void;
}) {
  const [confirmingPayment, setConfirmingPayment] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const customerLabel = order.customerName ?? order.customerPhone ?? "Lead sem nome";
  const itemSummary = order.items.length > 0
    ? order.items.map((item) => `${item.quantity}x ${item.title}`).join(", ")
    : "Pedido sem item vinculado";

  return (
    <div className="rounded-xl border p-3" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-100">{customerLabel}</p>
          <p className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
            {order.customerPhone ? <span>{order.customerPhone}</span> : null}
            {order.destinationCep ? <span>CEP {order.destinationCep}</span> : null}
            {order.updatedAt ? <span>{formatDateTime(order.updatedAt)}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <NeonBadge tone={commercialFlowTone(order.commercialFlowType)}>{formatCommercialFlowLabel(order.commercialFlowType)}</NeonBadge>
          <NeonBadge tone={revenueOwnerTone(order.revenueOwnerType)}>{formatRevenueOwnerLabel(order.revenueOwnerType)}</NeonBadge>
          {order.commissionEligible ? <NeonBadge tone="amber">comissão</NeonBadge> : null}
          <NeonBadge tone={orderStatusTone(order.status)}>{formatSalesCatalogOrderStatus(order.status)}</NeonBadge>
          <NeonBadge tone={paymentStatusTone(order.paymentStatus)}>{formatSalesCatalogPaymentStatus(order.paymentStatus)}</NeonBadge>
          <NeonBadge tone={fulfillmentStatusTone(order.fulfillmentStatus)}>{formatSalesCatalogFulfillmentStatus(order.fulfillmentStatus)}</NeonBadge>
        </div>
      </div>

      <div className="mt-3 rounded-xl border px-3 py-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
        <p className="line-clamp-2 text-sm text-slate-600">{itemSummary}</p>
        <p className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
          {order.total ? <span>Total {order.total}</span> : null}
          {order.shippingTotal ? <span>Frete {order.shippingTotal}</span> : null}
          {order.paymentMethod ? <span>{order.paymentMethod}</span> : null}
          {order.shippingMethod ? <span>{order.shippingMethod}</span> : null}
        </p>
        {order.items.some((item) => item.productOriginType !== "client" || item.commissionEligible) ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {order.items.map((item) => (
              <span key={item.id} className="inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                <BadgePercent className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {item.title}: {formatCommercialFlowLabel(item.commercialFlowType)}
                  {item.commissionEligible ? " com comissão" : ""}
                </span>
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-3 rounded-xl border px-3 py-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-200">Pagamento Pix</p>
            <p className="mt-1 text-sm text-slate-500">
              {paymentSession ? formatSalesCatalogPaymentSessionStatus(paymentSession.status) : "Nenhum checkout gerado"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {paymentSession?.checkoutUrl ? (
              <>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(paymentSession.checkoutUrl!)}
                  className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar link
                </button>
                <a
                  className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100"
                  href={paymentSession.checkoutUrl}
                  rel="noreferrer"
                  target="_blank"
                  style={{ borderColor: "var(--ch-border)" }}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir
                </a>
              </>
            ) : (
              <button
                type="button"
                disabled={paymentLoading || !order.total}
                onClick={onCreatePayment}
                className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10 disabled:opacity-50"
                style={{ borderColor: "var(--ch-border)" }}
              >
                {paymentLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <QrCode className="h-3.5 w-3.5" />}
                Gerar Pix
              </button>
            )}
          </div>
        </div>
      {paymentSession?.pixQrCode ? (
        <p className="mt-2 line-clamp-2 break-all text-sm text-slate-500">{paymentSession.pixQrCode}</p>
      ) : null}
      </div>

      <OrderOperationalChecklist order={order} paymentSession={paymentSession} />

      {order.items.filter(item => item.foodSummary).map(item => <div key={item.id} className="rounded-xl border border-slate-700 p-3 text-sm"><p className="font-semibold">{item.title}</p><p className="whitespace-pre-line">{item.foodSummary}</p></div>)}
      {order.items.some((item) => item.attributes.length > 0) ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {order.items.flatMap((item) => item.attributes.map((attribute) => (
            <span key={`${item.id}-${attribute.id}`} className="inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
              <SlidersHorizontal className="h-3 w-3 shrink-0" />
              <span className="truncate">{attribute.name}: {attribute.values.join(", ")}</span>
            </span>
          )))}
        </div>
      ) : null}

      <div className="mt-3 grid gap-2 lg:grid-cols-3">
        <label className="block">
          <FieldLabel>Pedido</FieldLabel>
          <select
            value={order.status}
            disabled={updating}
            onChange={(event) => onUpdate({ status: event.target.value as SalesCatalogOrderStatus })}
            className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none disabled:opacity-50 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            style={{ borderColor: "var(--ch-border)" }}
          >
            {orderStatusOptions.map((option) => (
              <option key={option} value={option}>{formatSalesCatalogOrderStatus(option)}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <FieldLabel>Pagamento</FieldLabel>
          <div className="relative">
            <CreditCard className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <select
              value={order.paymentStatus}
              disabled={updating}
              onChange={(event) => {
                const paymentStatus = event.target.value as SalesCatalogPaymentStatus;
                setConfirmingPayment(paymentStatus === "confirmed");
                if (paymentStatus !== "confirmed") onUpdate({ paymentStatus });
              }}
              className="h-10 w-full rounded-xl border bg-transparent pl-9 pr-3 text-sm outline-none disabled:opacity-50 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {paymentStatusOptions.map((option) => (
                <option key={option} value={option}>{formatSalesCatalogPaymentStatus(option)}</option>
              ))}
            </select>
          </div>
        </label>
        <label className="block">
          <FieldLabel>Execucao</FieldLabel>
          <div className="relative">
            <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <select
              value={order.fulfillmentStatus}
              disabled={updating}
              onChange={(event) => onUpdate({ fulfillmentStatus: event.target.value as SalesCatalogFulfillmentStatus })}
              className="h-10 w-full rounded-xl border bg-transparent pl-9 pr-3 text-sm outline-none disabled:opacity-50 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {fulfillmentStatusOptions.map((option) => (
                <option key={option} value={option}>{formatSalesCatalogFulfillmentStatus(option)}</option>
              ))}
            </select>
          </div>
        </label>
      </div>

      {confirmingPayment && order.paymentStatus !== "confirmed" ? (
        <div className="mt-3 space-y-2 rounded-xl border p-3" style={{ borderColor: "var(--ch-border)" }}>
          <label className="block text-sm">
            Referência da conferência financeira
            <textarea value={paymentReference} onChange={event => setPaymentReference(event.target.value)} maxLength={500} disabled={updating}
              className="mt-2 min-h-20 w-full rounded-xl border bg-transparent p-2 text-sm" style={{ borderColor: "var(--ch-border)" }}
              placeholder="Registre a consulta ao processador ou ao extrato da empresa." />
          </label>
          <p className="text-sm text-slate-500">Confirme somente após verificar o recebimento. O comprovante enviado pelo cliente, sozinho, não confirma o pagamento.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={updating || paymentReference.trim().length < 5} onClick={() => onUpdate({ paymentStatus: "confirmed", paymentVerificationReference: paymentReference.trim() })}
              className="min-h-9 rounded-xl border px-3 text-sm font-semibold disabled:opacity-50" style={{ borderColor: "var(--ch-border)" }}>Registrar recebimento conferido</button>
            <button type="button" disabled={updating} onClick={() => setConfirmingPayment(false)} className="min-h-9 px-3 text-sm">Cancelar</button>
          </div>
        </div>
      ) : null}

      {order.internalNotes || updating ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
          {updating ? <Loader2 className="mt-0.5 h-3.5 w-3.5 animate-spin text-emerald-700" /> : <ClipboardList className="mt-0.5 h-3.5 w-3.5 text-slate-500" />}
          <span className="min-w-0">{updating ? "Atualizando pedido..." : order.internalNotes}</span>
        </div>
      ) : null}
    </div>
  );
}

function OrderOperationalChecklist({
  order,
  paymentSession,
}: {
  order: ClientSalesCatalogOrder;
  paymentSession: ClientSalesCatalogPaymentSession | null;
}) {
  const paymentStep = buildPaymentOperationStep(order, paymentSession);
  const inventoryStep = buildInventoryOperationStep(order);
  const whatsappStep = buildWhatsappOperationStep(order);
  const fulfillmentStep = buildFulfillmentOperationStep(order);
  const nextStep = buildOrderNextStep(order, paymentSession);

  return (
    <div className="mt-3 rounded-xl border px-3 py-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-200">Pos-venda operacional</p>
          <p className="mt-1 text-sm text-slate-500">{nextStep}</p>
        </div>
        {order.inventoryDeductedAt || order.inventoryRestoredAt || order.paymentWhatsappNotifiedAt ? (
          <NeonBadge tone="green">rastreado</NeonBadge>
        ) : (
          <NeonBadge tone="amber">em aberto</NeonBadge>
        )}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <OperationStep icon={CreditCard} {...paymentStep} />
        <OperationStep icon={PackagePlus} {...inventoryStep} />
        <OperationStep icon={MessageSquareText} {...whatsappStep} />
        <OperationStep icon={ShieldCheck} {...fulfillmentStep} />
      </div>
    </div>
  );
}

function OperationStep({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof PackagePlus;
  label: string;
  value: string;
  hint: string;
  tone: SalesCatalogTone;
}) {
  return (
    <div className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">{label}</p>
        <Icon className="h-3.5 w-3.5 text-emerald-700" />
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-100">{value}</p>
      <p className="mt-1 line-clamp-2 text-sm leading-4 text-slate-500">{hint}</p>
      <div className="mt-2">
        <NeonBadge tone={tone}>{operationToneLabel(tone)}</NeonBadge>
      </div>
    </div>
  );
}

function PaymentSessionCard({ session }: { session: ClientSalesCatalogPaymentSession }) {
  return (
    <div className="rounded-xl border p-3" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-100">Pedido {session.orderId.slice(0, 8)}</p>
          <p className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
            <span>R$ {session.amount}</span>
            {session.providerPaymentId ? <span>MP {session.providerPaymentId}</span> : null}
            {session.createdAt ? <span>{formatDateTime(session.createdAt)}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <NeonBadge tone={commercialFlowTone(session.commercialFlowType)}>{formatCommercialFlowLabel(session.commercialFlowType)}</NeonBadge>
          <NeonBadge tone={revenueOwnerTone(session.paymentOwnerType)}>{formatRevenueOwnerLabel(session.paymentOwnerType)}</NeonBadge>
          {session.commissionEligible ? <NeonBadge tone="amber">comissão</NeonBadge> : null}
          <NeonBadge tone={paymentSessionTone(session.status)}>{formatSalesCatalogPaymentSessionStatus(session.status)}</NeonBadge>
        </div>
      </div>

      {session.checkoutUrl ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(session.checkoutUrl!)}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar checkout
          </button>
          <a
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100"
            href={session.checkoutUrl}
            rel="noreferrer"
            target="_blank"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir
          </a>
        </div>
      ) : null}

      {session.failureReason ? (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-rose-100">
          {session.failureReason}
        </p>
      ) : null}
    </div>
  );
}

function CatalogItemCard({
  item,
  agendaEnabled,
  confirmDelete,
  deleting,
  visibilityLoading,
  onCopy,
  onDelete,
  onEdit,
  onWhatsappVisibility,
  confirmWhatsappRemove,
  onWhatsappRemove,
}: {
  item: ClientSalesCatalogItem;
  agendaEnabled: boolean;
  confirmDelete: boolean;
  deleting: boolean;
  visibilityLoading: boolean;
  onCopy: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onWhatsappVisibility: (visible: boolean) => void;
  confirmWhatsappRemove: boolean;
  onWhatsappRemove: () => void;
}) {
  const cover = item.media.find((media) => media.kind === "image");
  const sourceLabel = item.source === "whatsapp_catalog" ? "WhatsApp" : "Interno";

  return (
    <div className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[92px_minmax(0,1fr)]" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)" }}>
      <div className="relative grid aspect-square place-items-center overflow-hidden rounded-xl border" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
        {cover ? (
          <Image alt={item.title} className="object-cover" fill sizes="92px" src={cover.storageUrl} />
        ) : (
          <Tags className="h-8 w-8 text-slate-600" />
        )}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-slate-100">{item.title}</p>
            <p className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
              {item.category ? <span>{item.category}</span> : null}
              {item.offer.salePrice ? (
                <span>Oferta {item.offer.salePrice} {item.currency}</span>
              ) : item.price ? (
                <span>{item.price} {item.currency}</span>
              ) : null}
              <span>{formatStatus(item.status)}</span>
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
            {item.storeFeatured ? <NeonBadge tone="green">Destaque loja{item.storeFeaturedRank ? ` #${item.storeFeaturedRank}` : ""}</NeonBadge> : null}
            {item.highlightLabel ? <NeonBadge tone="amber">{item.highlightLabel}</NeonBadge> : null}
            <NeonBadge tone={item.salesDestination === "appointment" && !agendaEnabled ? "amber" : salesDestinationTone(item.salesDestination)}>{item.salesDestination === "appointment" && !agendaEnabled ? "Agendamento indisponível" : formatSalesCatalogSalesDestination(item.salesDestination)}</NeonBadge>
            <NeonBadge tone={item.billingCycle === "recurring" ? "violet" : "zinc"}>{formatBillingCycleWithInterval(item.billingCycle, item.billingInterval)}</NeonBadge>
            <NeonBadge tone={item.source === "whatsapp_catalog" ? "green" : "cyan"}>{sourceLabel}</NeonBadge>
            {item.assignedAgentIds.length > 0 || item.assignedWhatsappInstanceIds.length > 0 ? (
              <NeonBadge tone="violet">{item.assignedAgentIds.length || item.assignedWhatsappInstanceIds.length} agente(s)</NeonBadge>
            ) : null}
            <NeonBadge tone={inventoryTone(item.inventory.status)}>{formatSalesCatalogStockStatus(item.inventory.status)}</NeonBadge>
            <NeonBadge tone={item.readiness === "ready" ? "green" : "amber"}>{formatReadiness(item.readiness)}</NeonBadge>
          </div>
        </div>

        <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-500">{item.description || "Sem descrição cadastrada."}</p>

        {hasOfferDetails(item) ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.price && item.offer.salePrice ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                de {item.price}
              </span>
            ) : null}
            {item.offer.salePrice ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-700" style={{ borderColor: "var(--ch-border)" }}>
                <BadgePercent className="h-3 w-3" />
                {item.offer.salePrice}
              </span>
            ) : null}
            {item.offer.couponCode ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-600" style={{ borderColor: "var(--ch-border)" }}>
                {item.offer.couponCode}
              </span>
            ) : null}
            {formatOfferWindow(item) ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                {formatOfferWindow(item)}
              </span>
            ) : null}
          </div>
        ) : null}

        {item.attributes.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.attributes.slice(0, 5).map((attribute) => (
              <span key={attribute.id} className="inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                <SlidersHorizontal className="h-3 w-3 shrink-0" />
                <span className="truncate">{attribute.name}: {attribute.values.join(", ")}</span>
              </span>
            ))}
          </div>
        ) : null}

        {item.skus.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.skus.slice(0, 6).map((sku) => (
              <span key={sku.id ?? sku.skuCode} className="inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-700" style={{ borderColor: "var(--ch-border)" }}>
                <Tags className="h-3 w-3 shrink-0" />
                <span className="truncate">{sku.skuCode}</span>
              </span>
            ))}
          </div>
        ) : null}

        {hasFulfillmentDetails(item) ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
              <Truck className="h-3 w-3" />
              {formatSalesCatalogFulfillmentMode(item.fulfillment.mode)}
            </span>
            {item.fulfillment.schedulingRequired ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                agendamento
              </span>
            ) : null}
            {item.fulfillment.serviceDuration ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                {item.fulfillment.serviceDuration}
              </span>
            ) : null}
          </div>
        ) : null}

        {hasInventoryDetails(item) ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.inventory.quantity !== null ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                <PackagePlus className="h-3 w-3" />
                {item.inventory.quantity} un.
              </span>
            ) : null}
            {item.inventory.lowStockThreshold !== null ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                alerta {item.inventory.lowStockThreshold}
              </span>
            ) : null}
            {item.inventory.allowBackorder ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                encomenda
              </span>
            ) : null}
            {item.inventory.notes ? (
              <span className="inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                <span className="truncate">{item.inventory.notes}</span>
              </span>
            ) : null}
          </div>
        ) : null}

        {hasShippingDetails(item) ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.shipping.weightGrams ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                <Truck className="h-3 w-3" />
                {formatSalesCatalogWeight(item.shipping.weightGrams)}
              </span>
            ) : null}
            {formatDimensions(item) ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                {formatDimensions(item)}
              </span>
            ) : null}
            {item.shipping.profile !== "default" ? (
              <span className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                {item.shipping.profile === "free" ? "frete grátis" : "frete a combinar"}
              </span>
            ) : null}
          </div>
        ) : null}

        {item.salesDestination === "external_site" && (item.productUrl || item.externalLinkButtonTag) ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.externalLinkButtonTag ? (
              <span className="inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-sm text-violet-200" style={{ borderColor: "var(--ch-border)" }}>
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">{item.externalLinkButtonTag}</span>
              </span>
            ) : null}
            {item.productUrl ? (
              <span className="inline-flex max-w-full items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
                <span className="truncate">{item.productUrl}</span>
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.media.slice(0, 6).map((media) => (
            <span key={media.id} className="inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-sm text-slate-500" style={{ borderColor: "var(--ch-border)" }}>
              <MediaIcon media={media} />
              {media.fileName}
            </span>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex min-h-9 min-w-0 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
            style={{ borderColor: "var(--ch-border)" }}
            title={item.salesDestination === "external_site" && item.externalLinkButtonTag ? item.externalLinkButtonTag : item.tag}
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="max-w-[220px] truncate">{item.salesDestination === "external_site" && item.externalLinkButtonTag ? item.externalLinkButtonTag : item.tag}</span>
          </button>
          {item.whatsappCatalogId ? (
            <button
              type="button"
              onClick={() => onWhatsappVisibility(item.whatsappCatalogHidden)}
              disabled={visibilityLoading}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-400/10 disabled:opacity-50"
              style={{ borderColor: "var(--ch-border)" }}
            >
              {visibilityLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : item.whatsappCatalogHidden ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              {item.whatsappCatalogHidden ? "Mostrar no WhatsApp" : "Ocultar no WhatsApp"}
            </button>
          ) : null}
          {item.whatsappCatalogId ? (
            <button
              type="button"
              onClick={onWhatsappRemove}
              disabled={visibilityLoading}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-red-700 transition hover:bg-rose-400/10 disabled:opacity-50"
              style={{ borderColor: "var(--ch-border)" }}
              title="Apaga o produto do catálogo do WhatsApp; ele continua na ConnectyHub"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirmWhatsappRemove ? "Confirmar remoção" : "Remover do WhatsApp"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <PencilLine className="h-3.5 w-3.5" />
            Editar
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            className={cn(
              "inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition disabled:opacity-50",
              confirmDelete ? "border-rose-400/35 bg-red-50 text-rose-100" : "text-slate-500 hover:bg-rose-400/10 hover:text-rose-100",
            )}
            style={{ borderColor: confirmDelete ? undefined : "var(--ch-border)" }}
          >
            {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            {confirmDelete ? "Confirmar" : "Excluir"}
          </button>
        </div>
      </div>
    </div>
  );
}

type LocalDeliveryZonesEditorProps = {
  authority: ShippingDraft["localDeliveryAuthority"];
  onAuthorityChange: (value: ShippingDraft["localDeliveryAuthority"]) => void;
  googleMapsConfig: GoogleMapsConfig | null;
  loadingGoogleMapsConfig: boolean;
  selectedZone: SalesCatalogLocalDeliveryZone | null;
  zones: SalesCatalogLocalDeliveryZone[];
  onAddZone: (shape: SalesCatalogLocalDeliveryZoneShape) => void;
  onChangeZoneShape: (zoneId: string, shape: SalesCatalogLocalDeliveryZoneShape) => void;
  onRemoveZone: (zoneId: string) => void;
  onSelectZone: (zoneId: string) => void;
  onUpdateZone: (zoneId: string, patch: Partial<SalesCatalogLocalDeliveryZone>) => void;
};

function CompanyLocationPolicyEditor({
  googleMapsConfig,
  loadingGoogleMapsConfig,
  locations,
  onAdd,
  onChange,
  onPrimary,
  onRemove,
}: {
  googleMapsConfig: GoogleMapsConfig | null;
  loadingGoogleMapsConfig: boolean;
  locations: CompanyLocationDraft[];
  onAdd: () => void;
  onChange: (index: number, patch: Partial<CompanyLocationDraft>) => void;
  onPrimary: (index: number) => void;
  onRemove: (index: number) => void;
}) {
  const configuredCount = locations.filter(isCompanyLocationDraftMeaningful).length;
  const [open, setOpen] = useState(false);
  const primaryLocation = locations.find((location) => location.isPrimary) ?? locations[0] ?? null;
  const primaryLocationSummary = primaryLocation
    ? [
        formatOrganizationLocationServiceMode(primaryLocation.serviceMode),
        primaryLocation.city ? `${primaryLocation.city}${primaryLocation.region ? `/${primaryLocation.region}` : ""}` : null,
      ]
        .filter(Boolean)
        .join(" - ")
    : "Sem referência";

  return (
    <section className="self-start overflow-hidden rounded-xl border border-slate-200 bg-cyan-300/5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-10 w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition hover:bg-cyan-400/10"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl border border-slate-200 bg-cyan-300/10 text-slate-700">
            <Store className="h-3.5 w-3.5" />
          </span>
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="block text-sm font-semibold text-slate-500">Localização da empresa</span>
            <span className="block truncate text-sm text-slate-500">
              {configuredCount > 0 ? primaryLocationSummary : "Obrigatorio: informe uma sede/base ou marque Sem sede fixa."}
            </span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <NeonBadge tone={configuredCount > 0 ? "green" : "rose"}>
            {configuredCount > 0 ? `${configuredCount} salva(s)` : "obrigatorio"}
          </NeonBadge>
          <ChevronDown className={cn("h-4 w-4 text-slate-700 transition", open ? "rotate-180" : "")} />
        </span>
      </button>

      {open ? (
        <div className="grid gap-3 border-t p-3" style={{ borderColor: "rgba(34, 211, 238, 0.22)" }}>
        {locations.map((location, index) => {
          const noFixedLocation = location.serviceMode === "no_fixed_location";

          return (
            <div
              key={`${location.id ?? "new"}-${index}`}
              className="rounded-xl border p-3"
              style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold text-slate-500">
                    {location.isPrimary ? "referência principal" : `referência ${index + 1}`}
                  </span>
                  <p className="mt-1 text-sm font-semibold text-slate-700">
                    {formatOrganizationLocationServiceMode(location.serviceMode)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!location.isPrimary ? (
                    <button
                      type="button"
                      onClick={() => onPrimary(index)}
                      className="inline-flex min-h-8 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10"
                      style={{ borderColor: "var(--ch-border)" }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Principal
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={locations.length === 1 && !isCompanyLocationDraftMeaningful(location)}
                    onClick={() => onRemove(index)}
                    className="inline-flex min-h-8 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-rose-100 transition hover:bg-rose-400/10 disabled:cursor-not-allowed disabled:opacity-45"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover
                  </button>
                </div>
              </div>

              <div className="grid gap-3 xl:grid-cols-[minmax(0,0.74fr)_minmax(0,1.26fr)]">
                <label className="block">
                  <FieldLabel>Nome da unidade</FieldLabel>
                  <input
                    value={location.label}
                    onChange={(event) => onChange(index, { label: event.target.value.slice(0, 80) })}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Ex: Loja Centro, Galpao, Operacao online"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>

                <div>
                  <FieldLabel>Tipo de sede</FieldLabel>
                  <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-4">
                    {companyLocationModeOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => onChange(index, { serviceMode: option.value })}
                        className={cn(
                          "min-h-[74px] rounded-xl border p-3 text-left transition",
                          location.serviceMode === option.value ? "border-slate-200 bg-cyan-300/15 text-cyan-50" : "text-slate-600 hover:bg-cyan-400/10",
                        )}
                        style={{ borderColor: location.serviceMode === option.value ? undefined : "var(--ch-border)" }}
                      >
                        <span className="block text-sm font-semibold">{option.label}</span>
                        <span className="mt-1 block text-sm leading-4 text-slate-500">{option.description}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {noFixedLocation ? (
                <div
                  className="mt-3 rounded-xl border p-3 text-sm font-semibold leading-5"
                  style={{
                    backgroundColor: "rgba(254, 243, 199, 0.96)",
                    borderColor: "rgba(245, 158, 11, 0.45)",
                    color: "#78350f",
                  }}
                >
                  O agente vai informar que a empresa não tem atendimento físico nem sede fixa aberta ao público. Frete e entrega local continuam funcionando pelas regras cadastradas abaixo.
                </div>
              ) : (
                <>
                  <div className="mt-3">
                    <CompanyLocationAddressSearch
                      apiKey={googleMapsConfig?.browserApiKey ?? ""}
                      configured={Boolean(googleMapsConfig?.configured)}
                      loading={loadingGoogleMapsConfig}
                      location={location}
                      onPatch={(patch) => onChange(index, patch)}
                    />
                  </div>

                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    <label className="block">
                      <FieldLabel>CEP</FieldLabel>
                      <input
                        value={location.cep}
                        onChange={(event) => onChange(index, { cep: cepInput(event.target.value) })}
                        className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        inputMode="numeric"
                        placeholder="00000-000"
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                    <label className="block">
                      <FieldLabel>Cidade</FieldLabel>
                      <input
                        value={location.city}
                        onChange={(event) => onChange(index, { city: event.target.value.slice(0, 80) })}
                        className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="Sao Paulo"
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                    <label className="block">
                      <FieldLabel>Estado</FieldLabel>
                      <input
                        value={location.region}
                        onChange={(event) => onChange(index, { region: event.target.value.slice(0, 40) })}
                        className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="SP"
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                  </div>

                  <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_140px_140px]">
                    <label className="block">
                      <FieldLabel>Link Google Maps</FieldLabel>
                      <input
                        value={location.mapsUrl}
                        onChange={(event) => onChange(index, { mapsUrl: event.target.value.slice(0, 260) })}
                        className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="https://maps.google.com/..."
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                    <label className="block">
                      <FieldLabel>Latitude</FieldLabel>
                      <input
                        value={location.latitude}
                        onChange={(event) => onChange(index, { latitude: event.target.value.slice(0, 32) })}
                        className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="-23.5505"
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                    <label className="block">
                      <FieldLabel>Longitude</FieldLabel>
                      <input
                        value={location.longitude}
                        onChange={(event) => onChange(index, { longitude: event.target.value.slice(0, 32) })}
                        className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder="-46.6333"
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                  </div>
                </>
              )}

              <label className="mt-3 block">
                <FieldLabel>Orientacao para o agente</FieldLabel>
                <textarea
                  value={location.notes}
                  onChange={(event) => onChange(index, { notes: event.target.value.slice(0, 300) })}
                  className="min-h-[82px] w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm leading-5 outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  placeholder="Ex: não atende presencialmente; retirada apenas combinada; galpão sem visita; empresa 100% online."
                  style={{ borderColor: "var(--ch-border)" }}
                />
              </label>
            </div>
          );
        })}

      <button
        type="button"
        disabled={locations.length >= 8}
        onClick={onAdd}
        className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-45"
        style={{ borderColor: "var(--ch-border)" }}
      >
        <Plus className="h-3.5 w-3.5" />
        Adicionar outra unidade ou base
      </button>
        </div>
      ) : null}
    </section>
  );
}

function CompanyLocationAddressSearch({
  apiKey,
  configured,
  loading,
  location,
  onPatch,
}: {
  apiKey: string;
  configured: boolean;
  loading: boolean;
  location: CompanyLocationDraft;
  onPatch: (patch: Partial<CompanyLocationDraft>) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onPatchRef = useRef(onPatch);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    onPatchRef.current = onPatch;
  }, [onPatch]);

  useEffect(() => {
    if (!configured || loading || !apiKey.trim()) {
      return;
    }

    let cancelled = false;
    let listener: GoogleMapsListener | null = null;

    loadGoogleMapsScript(apiKey)
      .then((google) => {
        if (cancelled || !inputRef.current) return;

        const autocomplete = google.maps.places?.Autocomplete;
        if (!autocomplete) {
          setLoadError("Busca de endereço indisponível. Digite o endereço manualmente.");
          return;
        }

        setLoadError(null);
        const placesAutocomplete = new autocomplete(inputRef.current, {
          componentRestrictions: { country: "br" },
          fields: ["formatted_address", "geometry", "name"],
        });

        listener = placesAutocomplete.addListener("place_changed", () => {
          const place = placesAutocomplete.getPlace();
          const placeLocation = place.geometry?.location;
          if (!placeLocation) return;

          onPatchRef.current({
            address: (place.formatted_address ?? place.name ?? inputRef.current?.value ?? "").slice(0, 240),
            latitude: String(roundCoordinate(placeLocation.lat())),
            longitude: String(roundCoordinate(placeLocation.lng())),
          });
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Busca de endereço indisponível. Digite o endereço manualmente.");
        }
      });

    return () => {
      cancelled = true;
      listener?.remove();
    };
  }, [apiKey, configured, loading, location.id]);

  return (
    <label className="block">
      <FieldLabel>Endereço da sede/base</FieldLabel>
      <div className="grid grid-cols-[40px_minmax(0,1fr)] rounded-xl border" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
        <span className="grid place-items-center text-slate-500">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        </span>
        <input
          ref={inputRef}
          value={location.address}
          onChange={(event) => onPatch({ address: event.target.value.slice(0, 240) })}
          className="h-11 min-w-0 bg-transparent pr-3 text-sm outline-none"
          placeholder="Digite e selecione o endereço da empresa"
        />
      </div>
      {loadError ? <p className="mt-1.5 text-sm text-amber-800">{loadError}</p> : null}
    </label>
  );
}

export function LocalDeliveryZonesEditor({
  authority, onAuthorityChange,
  googleMapsConfig,
  loadingGoogleMapsConfig,
  selectedZone,
  zones,
  onAddZone,
  onChangeZoneShape,
  onRemoveZone,
  onSelectZone,
  onUpdateZone,
}: LocalDeliveryZonesEditorProps) {
  const radiusDisabled = !selectedZone || selectedZone.shape !== "radius";

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-300/5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-amber-700" />
            <FieldLabel>Entrega local por área</FieldLabel>
          </div>
          <p className="text-sm leading-5 text-slate-500">
            Use raio, bairro e cidade, faixa de CEP ou desenho no mapa. O agente só oferece entrega onde existir zona ativa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onAddZone("radius")}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/10"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <Navigation className="h-3.5 w-3.5" />
            Raio
          </button>
          <button
            type="button"
            onClick={() => onAddZone("neighborhoods")}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/10"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <Tags className="h-3.5 w-3.5" />
            Bairros
          </button>
          <button type="button" onClick={() => onAddZone("cep")} className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/10" style={{ borderColor: "var(--ch-border)" }}>CEP</button>
          <button
            type="button"
            onClick={() => onAddZone("polygon")}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/10"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <MapPin className="h-3.5 w-3.5" />
            Mapa
          </button>
        </div>
      </div>

      <label className="mt-4 block text-sm text-slate-600">Critério para conferir o destino
        <select value={authority} onChange={event => onAuthorityChange(event.target.value as ShippingDraft["localDeliveryAuthority"])} className="mt-1 h-11 w-full rounded-xl border bg-[var(--ch-panel)] px-3" style={{ borderColor: "var(--ch-border)" }}>
          <option value="auto">Automático: localização, CEP, bairro e cidade</option><option value="coordinates">Somente localização (raio ou mapa)</option><option value="cep">Somente faixa de CEP</option><option value="address">Somente bairro e cidade</option>
        </select>
        <span className="mt-2 block text-slate-500">No automático, a localização recebida prevalece quando há zona no mapa; depois o CEP, se houver faixa cadastrada; depois bairro e cidade. Um destino fora do critério escolhido não usa outro para liberar a entrega.</span>
      </label>
      {zones.length > 0 ? (
        <div className="mt-4 grid gap-4 2xl:grid-cols-[240px_minmax(0,1fr)]">
          <div className="space-y-2">
            {zones.map((zone) => (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectZone(zone.id)}
                className={cn(
                  "w-full rounded-xl border p-3 text-left transition",
                  selectedZone?.id === zone.id ? "border-amber-200 bg-amber-300/15" : "hover:bg-amber-400/10",
                )}
                style={{ borderColor: selectedZone?.id === zone.id ? undefined : "var(--ch-border)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-slate-100">{zone.name}</p>
                  <NeonBadge tone={zone.active ? "green" : "rose"}>{zone.active ? "ativa" : "off"}</NeonBadge>
                </div>
                <p className="mt-1 text-sm text-slate-500">{formatLocalDeliveryZoneShape(zone.shape)}</p>
                <p className="mt-2 line-clamp-2 text-sm leading-4 text-slate-500">{formatLocalDeliveryZoneScope(zone)}</p>
              </button>
            ))}
          </div>

          {selectedZone ? (
            <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <FieldLabel>Zona selecionada</FieldLabel>
                  <p className="text-sm font-semibold text-slate-100">{selectedZone.name}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-200" style={{ borderColor: "var(--ch-border)" }}>
                    <input
                      checked={selectedZone.active}
                      type="checkbox"
                      onChange={(event) => onUpdateZone(selectedZone.id, { active: event.target.checked })}
                    />
                    Zona ativa
                  </label>
                  <button
                    type="button"
                    onClick={() => onRemoveZone(selectedZone.id)}
                    className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-rose-100 transition hover:bg-rose-400/10"
                    style={{ borderColor: "var(--ch-border)" }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                <label className="block">
                  <FieldLabel>Nome da zona</FieldLabel>
                  <input
                    value={selectedZone.name}
                    onChange={(event) => onUpdateZone(selectedZone.id, { name: event.target.value.slice(0, 80) })}
                    className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Ex: Até 5 km, Zona leste, Centro"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>

                <div>
                  <FieldLabel>Tipo de área</FieldLabel>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border p-1 sm:grid-cols-4" style={{ borderColor: "var(--ch-border)" }}>
                    {(["radius", "neighborhoods", "cep", "polygon"] as const).map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() => onChangeZoneShape(selectedZone.id, shape)}
                        className={cn(
                          "min-h-9 rounded-lg px-2 text-sm font-semibold transition",
                          selectedZone.shape === shape ? "bg-amber-300 text-slate-950" : "text-slate-500 hover:bg-amber-400/10 hover:text-amber-100",
                        )}
                      >
                        {shape === "radius" ? "Raio" : shape === "neighborhoods" ? "Bairros" : shape === "cep" ? "CEP" : "Mapa"}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block lg:col-span-2"><FieldLabel>Prioridade da zona</FieldLabel><input type="number" min={0} max={1000} value={selectedZone.priority ?? 0} onChange={event => onUpdateZone(selectedZone.id, { priority: Math.min(1000, Math.max(0, Math.trunc(Number(event.target.value)))) })} className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm" style={{ borderColor: "var(--ch-border)" }} /><span className="mt-1 block text-sm text-slate-500">Em sobreposição, vale a maior prioridade. Se empatar, a taxa fica pendente para conferência da loja.</span></label>
                {selectedZone.shape === "cep" ? <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">{(["cepStart", "cepEnd"] as const).map(key => <label key={key}><FieldLabel>{key === "cepStart" ? "CEP inicial" : "CEP final"}</FieldLabel><input inputMode="numeric" maxLength={9} value={selectedZone[key] ?? ""} onChange={event => onUpdateZone(selectedZone.id, { [key]: event.target.value.replace(/\D/g, "").slice(0, 8) })} className="h-11 w-full rounded-xl border bg-transparent px-3 text-sm" /></label>)}</div> : null}
                <div className="lg:col-span-2" hidden={selectedZone.shape === "cep" || selectedZone.shape === "neighborhoods"}>
                  <LocalDeliveryAddressSearch
                    apiKey={googleMapsConfig?.browserApiKey ?? ""}
                    configured={Boolean(googleMapsConfig?.configured)}
                    loading={loadingGoogleMapsConfig}
                    zone={selectedZone}
                    onPatch={(patch) => onUpdateZone(selectedZone.id, patch)}
                  />
                </div>

                <div hidden={selectedZone.shape === "cep" || selectedZone.shape === "neighborhoods"} className="grid gap-3 sm:grid-cols-3 lg:col-span-2">
                  <label className="block">
                    <FieldLabel>Latitude</FieldLabel>
                    <input
                      value={coordinateInput(selectedZone.baseLatitude)}
                      onChange={(event) => onUpdateZone(selectedZone.id, { baseLatitude: parseOptionalDecimal(event.target.value, -90, 90) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="decimal"
                      placeholder="-23.5505"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Longitude</FieldLabel>
                    <input
                      value={coordinateInput(selectedZone.baseLongitude)}
                      onChange={(event) => onUpdateZone(selectedZone.id, { baseLongitude: parseOptionalDecimal(event.target.value, -180, 180) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="decimal"
                      placeholder="-46.6333"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Raio km</FieldLabel>
                    <input
                      value={selectedZone.radiusKm ?? ""}
                      disabled={radiusDisabled}
                      onChange={(event) => onUpdateZone(selectedZone.id, { radiusKm: parseOptionalDecimal(event.target.value, 0.1, 200) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none disabled:cursor-not-allowed disabled:opacity-45 border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="decimal"
                      placeholder="5"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-5 lg:col-span-2">
                  <label className="block">
                    <FieldLabel>Valor</FieldLabel>
                    <input
                      value={selectedZone.price ?? ""}
                      onChange={(event) => onUpdateZone(selectedZone.id, { price: event.target.value.slice(0, 40) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="15,00"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Prazo mín.</FieldLabel>
                    <input
                      value={selectedZone.minDays ?? ""}
                      onChange={(event) => onUpdateZone(selectedZone.id, { minDays: parseOptionalNumber(event.target.value) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="numeric"
                      placeholder="0"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Prazo máx.</FieldLabel>
                    <input
                      value={selectedZone.maxDays ?? ""}
                      onChange={(event) => onUpdateZone(selectedZone.id, { maxDays: parseOptionalNumber(event.target.value) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      inputMode="numeric"
                      placeholder="1"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Pedido mín.</FieldLabel>
                    <input
                      value={selectedZone.orderMinimum ?? ""}
                      onChange={(event) => onUpdateZone(selectedZone.id, { orderMinimum: event.target.value.slice(0, 40) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="30,00"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                  <label className="block">
                    <FieldLabel>Grátis acima</FieldLabel>
                    <input
                      value={selectedZone.freeDeliveryThreshold ?? ""}
                      onChange={(event) => onUpdateZone(selectedZone.id, { freeDeliveryThreshold: event.target.value.slice(0, 40) })}
                      className="h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      placeholder="100,00"
                      style={{ borderColor: "var(--ch-border)" }}
                    />
                  </label>
                </div>

                {selectedZone.shape === "neighborhoods" ? (
                  <div className="grid gap-3 lg:col-span-2 lg:grid-cols-2">
                    <label className="block">
                      <FieldLabel>Bairros atendidos</FieldLabel>
                      <textarea
                        value={selectedZone.neighborhoods.join("\n")}
                        onChange={(event) => onUpdateZone(selectedZone.id, { neighborhoods: splitLocalDeliveryList(event.target.value) })}
                        className="min-h-28 w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder={"Centro\nMooca\nTatuape"}
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                    <label className="block">
                      <FieldLabel>Cidades atendidas</FieldLabel>
                      <textarea
                        value={selectedZone.cities.join("\n")}
                        onChange={(event) => onUpdateZone(selectedZone.id, { cities: splitLocalDeliveryList(event.target.value) })}
                        className="min-h-28 w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        placeholder={"Sao Paulo\nSanto Andre"}
                        style={{ borderColor: "var(--ch-border)" }}
                      />
                    </label>
                  </div>
                ) : null}

                <label className="block lg:col-span-2">
                  <FieldLabel>Observações para o agente</FieldLabel>
                  <textarea
                    value={selectedZone.notes ?? ""}
                    onChange={(event) => onUpdateZone(selectedZone.id, { notes: event.target.value.slice(0, 220) })}
                    className="min-h-20 w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none border-slate-200 bg-white text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    placeholder="Ex: informar portaria e ponto de referência"
                    style={{ borderColor: "var(--ch-border)" }}
                  />
                </label>

                <div className="lg:col-span-2" hidden={selectedZone.shape === "cep" || selectedZone.shape === "neighborhoods"}>
                  <LocalDeliveryMapEditor
                    apiKey={googleMapsConfig?.browserApiKey ?? ""}
                    configured={Boolean(googleMapsConfig?.configured)}
                    loading={loadingGoogleMapsConfig}
                    mapId={googleMapsConfig?.mapId ?? null}
                    zone={selectedZone}
                    onPatch={(patch) => onUpdateZone(selectedZone.id, patch)}
                  />
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed p-6 text-center" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
          <MapPin className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 text-sm font-semibold text-slate-200">Nenhuma zona local criada</p>
          <p className="mt-1 text-sm leading-5 text-slate-500">Crie uma zona por raio, bairros ou mapa para o agente saber onde pode entregar.</p>
        </div>
      )}
    </section>
  );
}

function LocalDeliveryAddressSearch({
  apiKey,
  configured,
  loading,
  zone,
  onPatch,
}: {
  apiKey: string;
  configured: boolean;
  loading: boolean;
  zone: SalesCatalogLocalDeliveryZone;
  onPatch: (patch: Partial<SalesCatalogLocalDeliveryZone>) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onPatchRef = useRef(onPatch);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    onPatchRef.current = onPatch;
  }, [onPatch]);

  useEffect(() => {
    if (!configured || loading || !apiKey.trim()) {
      return;
    }

    let cancelled = false;
    let listener: GoogleMapsListener | null = null;

    loadGoogleMapsScript(apiKey)
      .then((google) => {
        if (cancelled || !inputRef.current) return;

        const autocomplete = google.maps.places?.Autocomplete;
        if (!autocomplete) {
          setLoadError("Busca de endereço indisponível. Digite o endereço manualmente.");
          return;
        }

        setLoadError(null);
        const placesAutocomplete = new autocomplete(inputRef.current, {
          componentRestrictions: { country: "br" },
          fields: ["formatted_address", "geometry", "name"],
        });

        listener = placesAutocomplete.addListener("place_changed", () => {
          const place = placesAutocomplete.getPlace();
          const location = place.geometry?.location;
          if (!location) return;

          const point = {
            lat: roundCoordinate(location.lat()),
            lng: roundCoordinate(location.lng()),
          };

          onPatchRef.current({
            baseAddress: (place.formatted_address ?? place.name ?? inputRef.current?.value ?? "").slice(0, 220),
            baseLatitude: point.lat,
            baseLongitude: point.lng,
          });
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Busca de endereço indisponível. Digite o endereço manualmente.");
        }
      });

    return () => {
      cancelled = true;
      listener?.remove();
    };
  }, [apiKey, configured, loading, zone.id]);

  return (
    <label className="block">
      <FieldLabel>Endereço base</FieldLabel>
      <div className="grid grid-cols-[40px_minmax(0,1fr)] rounded-xl border" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
        <span className="grid place-items-center text-slate-500">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        </span>
        <input
          key={zone.id}
          ref={inputRef}
          value={zone.baseAddress ?? ""}
          onChange={(event) => onPatch({ baseAddress: event.target.value.slice(0, 220) })}
          className="h-11 min-w-0 bg-transparent pr-3 text-sm outline-none"
          placeholder="Digite e selecione o endereço da loja"
        />
      </div>
      {loadError ? <p className="mt-1.5 text-sm text-amber-800">{loadError}</p> : null}
    </label>
  );
}

/** Uma parte da tela que aparece só quando o submenu dela está escolhido (substitui as antigas sanfonas). */
function SubPane({
  show,
  children,
  className,
  id,
  title,
  icon: Icon,
}: {
  show: boolean;
  children: ReactNode;
  className?: string;
  id?: string;
  title?: string;
  icon?: LucideIcon;
}) {
  if (!show) return null;
  return (
    <section id={id} className={cn("space-y-3", className)}>
      {title ? (
        <h3 className="flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-semibold text-slate-900">
          {Icon ? <Icon className="h-4 w-4 text-blue-600" aria-hidden="true" /> : null}
          {title}
        </h3>
      ) : null}
      {children}
    </section>
  );
}

function StatTile({ icon: Icon, label, value, tone = "cyan" }: { icon: typeof PackagePlus; label: string; value: string; tone?: SalesCatalogTone }) {
  const toneStyle = salesCatalogToneStyles[tone];

  return (
    <div
      className="min-w-0 rounded-xl border px-2 py-2 sm:px-3 sm:py-2.5"
      style={{
        background: `linear-gradient(90deg, rgba(${toneStyle.rgb},0.13), rgba(255,255,255,0.022)), var(--ch-panel)`,
        borderColor: `rgba(${toneStyle.rgb},0.35)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.055), 0 8px 20px rgba(${toneStyle.rgb},0.035)`,
      }}
    >
      <div className="flex min-w-0 items-center justify-between gap-1.5">
        <p className="min-w-0 truncate text-sm tracking-[0.11em] text-slate-500 sm:text-[11px] sm:tracking-[0.16em]">{label}</p>
        <span
          className="hidden h-6 w-6 shrink-0 place-items-center rounded-xl sm:grid"
          style={{ background: `rgba(${toneStyle.rgb},0.14)`, color: toneStyle.fill }}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className={cn("mt-1 truncate text-[16px] font-semibold leading-none sm:text-[18px]", toneStyle.text)}>{value}</p>
    </div>
  );
}

function CommerceTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: SalesCatalogTone;
}) {
  const toneStyle = salesCatalogToneStyles[tone];

  return (
    <div
      className="min-w-0 rounded-xl border px-2 py-2 sm:px-3 sm:py-2.5"
      style={{
        background: `linear-gradient(90deg, rgba(${toneStyle.rgb},0.11), rgba(255,255,255,0.020)), var(--ch-panel)`,
        borderColor: `rgba(${toneStyle.rgb},0.34)`,
      }}
    >
      <div className="flex min-w-0 items-center justify-between gap-1.5">
        <p className="min-w-0 truncate text-sm tracking-[0.10em] text-slate-500 sm:text-[11px] sm:tracking-[0.16em]">{label}</p>
        <span
          className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-sm font-semibold"
          style={{ background: `rgba(${toneStyle.rgb},0.15)`, color: toneStyle.fill }}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function CommercialFlowFilterBar({
  value,
  onChange,
  className,
}: {
  value: CommercialFlowFilter;
  onChange: (value: CommercialFlowFilter) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {commercialFlowFilterOptions.map((option) => {
        const active = value === option.value;

        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition",
              active ? "border-slate-200 bg-cyan-300/15 text-slate-700" : "text-slate-500 hover:bg-cyan-400/10 hover:text-cyan-100",
            )}
            style={{ borderColor: active ? undefined : "var(--ch-border)" }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function CommerceRevenueOverview({ summary }: { summary: CommerceSummary }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 xl:gap-3">
        <RevenueMetric label="Pedidos criados" value={formatCurrency(summary.orderAmount)} hint={`${summary.orderCount} pedido(s)`} tone="cyan" />
        <RevenueMetric label="Pagamentos aprovados" value={formatCurrency(summary.approvedAmount)} hint={`${summary.approvedPayments} checkout(s)`} tone="green" />
        <RevenueMetric label="Aguardando pagamento" value={formatCurrency(summary.pendingAmount)} hint={`${summary.pendingPayments} pendente(s)`} tone="amber" />
        <RevenueMetric label="Base com comissão" value={formatCurrency(summary.commissionApprovedAmount)} hint={`${summary.commissionOrders} pedido(s)`} tone="violet" />
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {summary.flows.map((flow) => (
          <CommerceFlowCard key={flow.flow} flow={flow} />
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <RevenueSplitRow
          label="Valores aprovados do cliente"
          value={formatCurrency(summary.clientApprovedAmount)}
          hint="Venda própria cai na conta conectada do cliente"
          tone="green"
        />
        <RevenueSplitRow
          label="Valores aprovados ConnectyHub"
          value={formatCurrency(summary.connectyHubApprovedAmount)}
          hint="Revenda ou venda direta com recebimento ConnectyHub"
          tone="cyan"
        />
        <RevenueSplitRow
          label="Valores aprovados em split"
          value={formatCurrency(summary.splitApprovedAmount)}
          hint="Recebimento dividido entre as partes"
          tone="amber"
        />
        <RevenueSplitRow
          label="Valores aprovados parceiros"
          value={formatCurrency(summary.externalApprovedAmount)}
          hint="Produto ou provedor externo"
          tone="violet"
        />
      </div>
    </div>
  );
}

function RevenueMetric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone: SalesCatalogTone;
}) {
  return (
    <div className="min-w-0 rounded-xl border px-2 py-2 sm:px-3 sm:py-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
      <div className="flex min-w-0 items-center justify-between gap-1.5 sm:gap-3">
        <p className="min-w-0 truncate text-sm tracking-[0.11em] text-slate-500 sm:text-[11px] sm:tracking-widest">{label}</p>
        <span className="hidden sm:inline-flex"><NeonBadge tone={tone}>{hint}</NeonBadge></span>
      </div>
      <p className="mt-1 truncate text-sm font-semibold text-slate-100 sm:mt-3 sm:text-[20px]">{value}</p>
    </div>
  );
}

function CommerceFlowCard({ flow }: { flow: CommerceFlowSummary }) {
  return (
    <div className="rounded-xl border px-3 py-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
      <div className="flex items-center justify-between gap-2">
        <NeonBadge tone={commercialFlowTone(flow.flow)}>{formatCommercialFlowLabel(flow.flow)}</NeonBadge>
        <span className="text-sm text-slate-500">{flow.orders} pedido(s)</span>
      </div>
      <p className="mt-3 text-[18px] font-semibold text-slate-100">{formatCurrency(flow.approvedAmount)}</p>
      <p className="mt-1 text-sm text-slate-500">{formatCommercialFlowDescription(flow.flow)}</p>
      <div className="mt-3 grid gap-1.5 text-sm text-slate-500">
        <SummaryLine label="Pedidos" value={formatCurrency(flow.orderAmount)} />
        <SummaryLine label="Pendentes" value={`${flow.pendingPayments} / ${formatCurrency(flow.pendingAmount)}`} />
        <SummaryLine label="Falhas" value={String(flow.failedPayments)} />
        <SummaryLine label="Recebedor" value={formatRevenueOwnerLabel(flow.paymentOwnerType)} />
        {flow.commissionApprovedAmount > 0 ? <SummaryLine label="Base comissão" value={formatCurrency(flow.commissionApprovedAmount)} /> : null}
      </div>
    </div>
  );
}

function RevenueSplitRow({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone: SalesCatalogTone;
}) {
  return (
    <div className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-100">{label}</p>
          <p className="mt-1 text-sm text-slate-500">{hint}</p>
        </div>
        <NeonBadge tone={tone}>{value}</NeonBadge>
      </div>
    </div>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="min-w-0 truncate text-right text-slate-600">{value}</span>
    </div>
  );
}

function getMercadoPagoConnectionErrorMessage(reason: string | null) {
  if (reason === "config") {
    return "Mercado Pago ainda precisa ser configurado no painel admin da ConnectyHub. Depois disso, conecte pela seção Integrações.";
  }

  if (reason === "invalid_oauth_credentials") {
    return "As credenciais do aplicativo Mercado Pago da ConnectyHub não foram aceitas. Confira se o Client ID e o App ID do aplicativo, não o e-mail da conta, e tente novamente.";
  }

  if (reason === "missing_company") {
    return "Escolha uma empresa antes de conectar o Mercado Pago.";
  }

  if (reason === "invalid_state") {
    return "Não conseguimos validar o retorno do Mercado Pago. Tente conectar novamente.";
  }

  if (reason === "token_exchange") {
    return "Mercado Pago retornou a autorização, mas não conseguimos concluir a conexão. Tente novamente ou chame o suporte.";
  }

  return "Não foi possível abrir a conexão com Mercado Pago agora. Tente novamente ou chame o suporte.";
}

function getPagBankConnectionErrorMessage(reason: string | null) {
  if (reason === "config") {
    return "PagBank ainda precisa ser configurado no painel admin da ConnectyHub. Depois disso, conecte pela seção Integrações.";
  }

  if (reason === "invalid_oauth_credentials") {
    return "As credenciais do aplicativo PagBank da ConnectyHub não foram aceitas. Confira Client ID, Client Secret e token do app no PagBank.";
  }

  if (reason === "missing_company") {
    return "Escolha uma empresa antes de conectar o PagBank.";
  }

  if (reason === "invalid_state") {
    return "Não conseguimos validar o retorno do PagBank. Tente conectar novamente.";
  }

  if (reason === "token_exchange") {
    return "PagBank retornou a autorização, mas não conseguimos concluir a conexão. Tente novamente ou chame o suporte.";
  }

  return "Não foi possível abrir a conexão com PagBank agora. Tente novamente ou chame o suporte.";
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
      <p className="text-sm tracking-[0.16em] text-slate-500">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-slate-200">{value}</p>
    </div>
  );
}

function formatBillingCycleWithInterval(cycle: SalesCatalogBillingCycle, interval: SalesCatalogBillingInterval) {
  if (cycle === "one_time") return "pagamento único";
  return `recorrente ${formatBillingInterval(interval)}`;
}

function formatBillingInterval(value: SalesCatalogBillingInterval) {
  if (value === "week") return "semanal";
  if (value === "quarter") return "trimestral";
  if (value === "year") return "anual";
  return "mensal";
}

function SalesProductFormTabs({
  activeTab,
  onChange,
  tabs,
}: {
  activeTab: SalesCatalogProductFormTab;
  onChange: (tab: SalesCatalogProductFormTab) => void;
  tabs: Array<{ id: SalesCatalogProductFormTab; label: string; icon: LucideIcon }>;
}) {
  return (
    <div className="grid grid-cols-2 gap-1.5 rounded-xl border p-1.5 sm:grid-cols-3 xl:grid-cols-6" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-semibold transition",
              active ? "border-blue-200 bg-white text-blue-700 shadow-sm" : "border-transparent text-slate-500 hover:bg-white hover:text-slate-900",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function DestinationButton({
  active,
  disabled = false,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-10 min-w-0 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        active ? "border-slate-200 bg-cyan-300/15 text-slate-700" : "text-slate-500 hover:bg-cyan-400/10 hover:text-cyan-100",
      )}
      style={{ borderColor: active ? undefined : "var(--ch-border)" }}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function LocalDeliveryMapEditor({
  apiKey,
  configured,
  loading,
  mapId,
  zone,
  onPatch,
}: {
  apiKey: string;
  configured: boolean;
  loading: boolean;
  mapId: string | null;
  zone: SalesCatalogLocalDeliveryZone;
  onPatch: (patch: Partial<SalesCatalogLocalDeliveryZone>) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<GoogleMapsMap | null>(null);
  const overlaysRef = useRef<{ circle: GoogleMapsCircle | null; polygon: GoogleMapsPolygon | null; listeners: GoogleMapsListener[] }>({
    circle: null,
    polygon: null,
    listeners: [],
  });
  const [mapReadyVersion, setMapReadyVersion] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured || !apiKey.trim()) {
      return;
    }

    let cancelled = false;
    const overlays = overlaysRef.current;

    loadGoogleMapsScript(apiKey)
      .then((google) => {
        if (cancelled || !containerRef.current) return;

        setLoadError(null);
        mapRef.current = new google.maps.Map(containerRef.current, {
          center: defaultLocalDeliveryMapCenter,
          zoom: 12,
          ...(mapId ? { mapId } : {}),
          clickableIcons: false,
          fullscreenControl: false,
          mapTypeControl: false,
          streetViewControl: false,
        });
        setMapReadyVersion((current) => current + 1);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Não foi possível carregar o Google Maps. Confira a chave na manutencao.");
        }
      });

    return () => {
      cancelled = true;
      clearLocalDeliveryMapOverlays(overlays);
    };
  }, [apiKey, configured, mapId]);

  useEffect(() => {
    if (!configured || !mapReadyVersion || !mapRef.current || !window.google?.maps) return;

    const google = window.google;
    const map = mapRef.current;
    const center = getLocalDeliveryMapCenter(zone);
    const overlays = overlaysRef.current;

    clearLocalDeliveryMapOverlays(overlays);
    map.setCenter(center);

    const showRadiusCircle = zone.shape === "radius" || (zone.shape === "polygon" && zone.polygon.length === 0);

    if (showRadiusCircle) {
      map.setZoom(zone.radiusKm && zone.radiusKm > 12 ? 10 : 13);

      if (isValidCoordinate(zone.baseLatitude, zone.baseLongitude)) {
        const circle = new google.maps.Circle({
          center: { lat: zone.baseLatitude, lng: zone.baseLongitude },
          draggable: true,
          editable: true,
          fillColor: "#fbbf24",
          fillOpacity: 0.16,
          map,
          radius: Math.max(0.1, zone.radiusKm ?? 5) * 1000,
          strokeColor: "#f59e0b",
          strokeOpacity: 0.9,
          strokeWeight: 2,
        });

        overlays.circle = circle;
        overlays.listeners.push(
          google.maps.event.addListener(circle, "center_changed", () => {
            const nextCenter = circle.getCenter();
            if (!nextCenter) return;
            onPatch({ baseLatitude: roundCoordinate(nextCenter.lat()), baseLongitude: roundCoordinate(nextCenter.lng()) });
          }),
          google.maps.event.addListener(circle, "radius_changed", () => {
            onPatch({ radiusKm: roundDistanceKm(circle.getRadius() / 1000) });
          }),
        );
      }
    }

    if (zone.shape === "polygon") {
      if (zone.polygon.length > 1) {
        const bounds = new google.maps.LatLngBounds();
        zone.polygon.forEach((point) => bounds.extend(point));
        map.fitBounds(bounds);
      } else {
        map.setZoom(13);
      }

      if (zone.polygon.length > 0) {
        const polygon = new google.maps.Polygon({
          draggable: true,
          editable: true,
          fillColor: "#22c55e",
          fillOpacity: 0.14,
          map,
          paths: zone.polygon,
          strokeColor: "#10b981",
          strokeOpacity: 0.9,
          strokeWeight: 2,
        });
        const path = polygon.getPath();
        const syncPolygon = () => onPatch({ polygon: readGoogleMapsPolygonPath(path) });

        overlays.polygon = polygon;
        overlays.listeners.push(
          google.maps.event.addListener(path, "set_at", syncPolygon),
          google.maps.event.addListener(path, "insert_at", syncPolygon),
          google.maps.event.addListener(path, "remove_at", syncPolygon),
        );
      }
    }

    overlays.listeners.push(
      google.maps.event.addListener(map, "click", (event: { latLng?: { lat: () => number; lng: () => number } }) => {
        if (!event.latLng) return;

        const point = {
          lat: roundCoordinate(event.latLng.lat()),
          lng: roundCoordinate(event.latLng.lng()),
        };

        if (zone.shape === "polygon") {
          onPatch({ polygon: [...zone.polygon, point] });
          return;
        }

        onPatch({ baseLatitude: point.lat, baseLongitude: point.lng });
      }),
    );

    return () => {
      clearLocalDeliveryMapOverlays(overlays);
    };
  }, [configured, mapReadyVersion, zone, onPatch]);

  if (loading) {
    return (
      <div className="grid min-h-[280px] place-items-center rounded-xl border border-dashed text-sm text-slate-500" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
        <Loader2 className="mb-2 h-5 w-5 animate-spin" />
        Carregando mapa...
      </div>
    );
  }

  if (!configured) {
    return (
      <div className="rounded-xl border border-dashed p-4" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 text-amber-800" />
          <div>
            <p className="text-sm font-semibold text-slate-200">Mapa aguardando credencial Google</p>
            <p className="mt-1 text-sm leading-5 text-slate-500">
              Configure GOOGLE_MAPS_BROWSER_API_KEY na Sala de Manutencao para desenhar raio e poligono no mapa. Enquanto isso, bairros/cidades e coordenadas manuais continuam funcionando.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <FieldLabel>Mapa da área</FieldLabel>
          <p className="text-sm leading-5 text-slate-500">
            {zone.shape === "polygon"
              ? "Use endereço e raio para alcance rápido ou clique no mapa para desenhar uma área."
              : "Clique no mapa para definir o centro. Arraste ou redimensione o raio."}
          </p>
        </div>
        {zone.shape === "polygon" ? (
          <button
            type="button"
            onClick={() => onPatch({ polygon: [] })}
            className="inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-500 transition hover:bg-amber-400/10 hover:text-amber-100"
            style={{ borderColor: "var(--ch-border)" }}
          >
            <X className="h-3.5 w-3.5" />
            Limpar desenho
          </button>
        ) : null}
      </div>
      {loadError ? (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-rose-100">
          {loadError}
        </div>
      ) : null}
      <div ref={containerRef} className="h-[360px] overflow-hidden rounded-xl border" style={{ borderColor: "var(--ch-border)" }} />
    </div>
  );
}

function FieldLabel({ children, help }: { children: string; help?: string }) {
  const helpText = help ?? salesCatalogHelpText[children];

  return (
    <span className="mb-1.5 flex items-center gap-1.5 text-sm text-slate-500">
      {children}
      {helpText ? <HelpHint title={children}>{helpText}</HelpHint> : null}
    </span>
  );
}

function MediaIcon({ media }: { media: SalesCatalogMedia }) {
  if (media.kind === "image") return <ImageIcon className="h-3 w-3" />;
  if (media.kind === "video") return <Video className="h-3 w-3" />;
  return <FileText className="h-3 w-3" />;
}

function FileIcon({ contentType, fileName }: { contentType: string; fileName: string }) {
  const lowerType = contentType.toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (lowerType.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(lowerName)) return <ImageIcon className="h-3 w-3" />;
  if (lowerType.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(lowerName)) return <Video className="h-3 w-3" />;
  return <FileText className="h-3 w-3" />;
}

function inferImportSourceKindFromFile(file: File): SalesCatalogImportSourceKind {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();

  if (type.includes("pdf") || name.endsWith(".pdf")) return "pdf";
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(name)) return "image";
  if (type.includes("spreadsheet") || /\.(xlsx?|ods)$/i.test(name)) return "excel";
  if (type.includes("csv") || name.endsWith(".csv") || name.endsWith(".tsv")) return "csv";
  return "text";
}

function resolveCatalogImportSourceKind(option: CatalogImportPlatformOption, files: File[]) {
  const inferred = files[0] ? inferImportSourceKindFromFile(files[0]) : option.sourceKind;

  if (option.value === "auto" || option.sourceKind === "mixed" || option.value === "generic_sheet") {
    return option.acceptedSourceKinds.includes(inferred) ? inferred : option.sourceKind;
  }

  return option.sourceKind;
}

function getInvalidCatalogImportFiles(files: File[], option: CatalogImportPlatformOption) {
  if (option.value === "auto") return [];

  return files.filter((file) => !option.acceptedSourceKinds.includes(inferImportSourceKindFromFile(file)));
}

function formatFileSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  if (size >= 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${size} B`;
}

async function buildCatalogImportPreviewItems(files: File[], platform: SalesCatalogImportPlatform): Promise<CatalogImportPreviewItem[]> {
  const previews: CatalogImportPreviewItem[] = [];

  for (const file of files) {
    const sourceKind = inferImportSourceKindFromFile(file);

    if (sourceKind === "csv" || sourceKind === "text") {
      const text = (await file.text().catch(() => "")).slice(0, 260000);
      previews.push(...extractCatalogImportPreviewItemsFromText(text, file.name, platform));
    } else {
      previews.push({
        id: `${file.name}-${file.size}`,
        title: file.name,
        detail: sourceKind === "image" ? "Imagem enviada para leitura do cardápio." : "Arquivo enviado para leitura da IA.",
        price: null,
        imageUrl: null,
        status: "scanning",
      });
    }
  }

  return previews.slice(0, 80);
}

function extractCatalogImportPreviewItemsFromText(text: string, fileName: string, platform: SalesCatalogImportPlatform) {
  const rows = parseDelimitedPreviewRows(text);
  if (rows.length < 2) return [];

  const headers = rows[0]!.map(normalizeImportPreviewColumn);

  return rows.slice(1)
    .map((row, index): CatalogImportPreviewItem | null => {
      const title = readImportPreviewCell(row, headers, ["nome", "name", "title", "titulo", "produto", "product", "post_title"]);
      if (!title) return null;

      const price = readImportPreviewCell(row, headers, [
        "preco",
        "price",
        "regular_price",
        "sale_price",
        "preco_normal",
        "preco_regular",
        "valor",
        "variant_price",
      ]);
      const category = readImportPreviewCell(row, headers, ["categorias", "categories", "categoria", "category", "tipo"]);
      const description = readImportPreviewCell(row, headers, ["descricao_curta", "short_description", "descricao", "description"]);
      const imageUrl = readImportPreviewCell(row, headers, ["imagens", "images", "image", "image_src", "url_imagem", "foto"]);
      const detail = [category, description || formatImportPlatform(platform)]
        .filter(Boolean)
        .join(" / ")
        .slice(0, 180);

      return {
        id: `${fileName}-${index}-${title}`,
        title: title.slice(0, 140),
        detail,
        price: formatImportPreviewPrice(price),
        imageUrl: imageUrl ? imageUrl.split(",")[0]?.trim() ?? null : null,
        status: price ? "scanning" : "warning",
      };
    })
    .filter((item): item is CatalogImportPreviewItem => Boolean(item))
    .slice(0, 80);
}

function parseDelimitedPreviewRows(text: string) {
  const delimiter = detectPreviewDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === "\"") {
      if (quoted && next === "\"") {
        cell += "\"";
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }

    if (!quoted && char === delimiter) {
      row.push(cell.trim());
      cell = "";
      continue;
    }

    if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
      if (rows.length >= 82) break;
      continue;
    }

    cell += char ?? "";
  }

  if (cell.trim() || row.length > 0) {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
  }

  return rows;
}

function detectPreviewDelimiter(text: string) {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const candidates = [",", ";", "\t"];

  return candidates
    .map((delimiter) => ({ delimiter, count: firstLine.split(delimiter).length }))
    .sort((left, right) => right.count - left.count)[0]?.delimiter ?? ",";
}

function readImportPreviewCell(row: string[], headers: string[], aliases: string[]) {
  const normalizedAliases = aliases.map(normalizeImportPreviewColumn);

  for (const alias of normalizedAliases) {
    const index = headers.indexOf(alias);
    const value = index >= 0 ? row[index]?.trim() : "";
    if (value) return value;
  }

  return null;
}

function normalizeImportPreviewColumn(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function formatImportPreviewPrice(value: string | null) {
  const cleaned = value?.trim();
  if (!cleaned) return null;
  if (/^r\$/i.test(cleaned)) return cleaned;
  return `R$ ${cleaned}`;
}

function mapImportItemToPreviewItem(item: ClientSalesCatalogImportItem): CatalogImportPreviewItem {
  return {
    id: item.id,
    title: item.title,
    detail: [item.category, formatImportDestination(item.salesDestination), item.warnings[0]]
      .filter(Boolean)
      .join(" / "),
    price: item.price ? `R$ ${item.price}` : null,
    imageUrl: item.imageUrl,
    status: item.status === "error"
      ? "failed"
      : item.warnings.length > 0 || item.status === "draft"
        ? "warning"
        : item.status === "ready" || item.status === "published"
          ? "ready"
          : "scanning",
  };
}

function isCatalogImportJobActive(job: ClientSalesCatalogImportJob) {
  return job.status === "uploaded" || job.status === "extracting" || job.status === "publishing";
}

function isCatalogImportItemPublishedToCatalog(item: ClientSalesCatalogImportItem) {
  return item.status === "published" || Boolean(item.publishedCatalogItemId) || Boolean(item.publishedLinkButtonId);
}

function isCatalogImportItemPendingReview(item: ClientSalesCatalogImportItem) {
  return !isCatalogImportItemPublishedToCatalog(item) && item.status !== "discarded";
}

function isCatalogImportJobCanceled(job: ClientSalesCatalogImportJob) {
  return job.status === "failed"
    && (
      job.stats.cancelled === true
      || /cancelad/i.test(job.errorMessage ?? "")
    );
}

function canCancelCatalogImportJob(job: ClientSalesCatalogImportJob) {
  return (job.status === "uploaded" || job.status === "extracting" || job.status === "review_required" || job.status === "ready_to_publish")
    && !isCatalogImportJobCanceled(job);
}

function getCatalogImportJobProgress(job: ClientSalesCatalogImportJob) {
  if (job.status === "failed" || job.status === "published") return 100;
  if (job.status === "ready_to_publish" || job.status === "review_required") return 100;
  if (job.status === "publishing") return 88;
  if (job.status === "extracting") return Math.min(86, 42 + Math.max(1, job.items.length) * 4);
  return job.items.length > 0 ? 38 : 18;
}

function getCatalogImportMonitorProgress(monitor: CatalogImportMonitorState) {
  if (monitor.status === "failed") return 100;
  if (monitor.status === "preparing") return 12;
  if (monitor.status === "uploading") {
    if (monitor.previewItems.length === 0) return 26;
    return Math.min(72, 30 + Math.round((monitor.visiblePreviewCount / Math.max(1, monitor.previewItems.length)) * 42));
  }
  return 30;
}

function getCatalogImportMonitorMessage(job: ClientSalesCatalogImportJob) {
  if (isCatalogImportJobCanceled(job)) return "Importação cancelada. Nenhum produto sera publicado.";
  if (job.status === "uploaded") return "Importação recebida. A fila vai iniciar a leitura em instantes.";
  if (job.status === "extracting" && job.sourcePlatform === "whatsapp_catalog") return "A Inngest está buscando os produtos no catálogo WhatsApp do agente.";
  if (job.status === "extracting") return "A IA está lendo o arquivo e separando produtos, preços, imagens e duplicidades.";
  if (job.status === "review_required") return "Produtos encontrados. Alguns itens precisam da sua revisão antes de publicar.";
  if (job.status === "ready_to_publish") return "Produtos encontrados e prontos para publicar no catálogo.";
  if (job.status === "publishing") return "Publicando produtos no catálogo da empresa.";
  if (job.status === "published") return "Produtos publicados. Eles já podem aparecer para o agente e no atendimento manual.";
  return job.errorMessage ?? "A importação falhou. Revise o arquivo ou tente novamente.";
}

function formatCatalogImportMonitorStatus(value: CatalogImportMonitorStatus) {
  if (value === "preparing") return "preparando";
  if (value === "uploading") return "enviando";
  return formatImportJobStatus(value);
}

function formatCatalogImportJobStatus(job: ClientSalesCatalogImportJob) {
  if (isCatalogImportJobCanceled(job)) return "cancelado";
  return formatImportJobStatus(job.status);
}

function catalogImportJobStatusTone(job: ClientSalesCatalogImportJob): SalesCatalogTone {
  if (isCatalogImportJobCanceled(job)) return "zinc";
  return importJobStatusTone(job.status);
}

function formatImportSourceKind(value: SalesCatalogImportSourceKind) {
  if (value === "csv") return "CSV";
  if (value === "excel") return "Excel";
  if (value === "site") return "Site";
  if (value === "pdf") return "PDF";
  if (value === "image") return "Imagem";
  if (value === "mixed") return "Misto";
  return "Texto";
}

function formatImportPlatform(value: SalesCatalogImportPlatform) {
  if (value === "woocommerce") return "WooCommerce";
  if (value === "shopify") return "Shopify";
  if (value === "wix") return "Wix Stores";
  if (value === "nuvemshop") return "Nuvemshop";
  if (value === "loja_integrada") return "Loja Integrada";
  if (value === "tray") return "Tray";
  if (value === "anota_ai") return "Anota Ai";
  if (value === "ifood") return "iFood / delivery";
  if (value === "whatsapp_catalog") return "Catálogo WhatsApp";
  if (value === "generic_menu") return "PDF ou foto";
  if (value === "generic_sheet") return "Planilha";
  return "Auto";
}

function getCatalogImportPlatformOption(value: SalesCatalogImportPlatform) {
  return catalogImportPlatformOptions.find((option) => option.value === value) ?? defaultCatalogImportPlatformOption;
}

function getCatalogImportPlatformNotice(value: SalesCatalogImportPlatform, sourceKind: SalesCatalogImportSourceKind) {
  if (value === "anota_ai") {
    return {
      title: "Anota Ai entra como origem prioritaria",
      description: "Para clientes vindos do Anota Ai, envie exportação, planilha, PDF ou foto do cardápio. A IA tenta separar categorias, sabores, tamanhos, adicionais e combos. Imagens só entram automaticamente quando o arquivo tiver URL publica acessivel; se vier foto/PDF, o lojista completa as fotos depois.",
    };
  }

  if (value === "ifood" || value === "generic_menu" || sourceKind === "pdf" || sourceKind === "image") {
    return {
      title: "Cardápio por PDF ou foto",
      description: "A IA pode extrair nome, descrição, preço, categorias e adicionais. Ela não deve inventar fotos comerciais: depois da importação, o cliente revisa e sobe imagens reais dos produtos quando necessario.",
    };
  }

  if (value === "woocommerce" || value === "shopify" || value === "wix" || value === "nuvemshop" || value === "loja_integrada" || value === "tray") {
    return {
      title: "Exportação de loja virtual",
      description: "Se a planilha trouxer URLs de imagens, a ConnectyHub tenta trazer essas imagens para o armazenamento do usuário ao publicar produtos para checkout interno. URLs privadas, expiradas ou bloqueadas geram aviso para upload manual.",
    };
  }

  return {
    title: "Importação assistida por IA",
    description: "Selecione a plataforma quando souber a origem. Isso ajuda a IA a interpretar campos, variações, adicionais e imagens com menos revisão manual.",
  };
}

function getImportDestinationNotice(targetMode: SalesCatalogImportTargetMode, defaultDestination: SalesCatalogImportDestination) {
  if (targetMode === "connectyhub_checkout") {
    return {
      title: "Venda fica dentro da ConnectyHub",
      description: "Os produtos são cadastrados para o agente vender no WhatsApp e gerar checkout ConnectyHub. Links externos do arquivo viram apenas evidencia, não levam o lead para fora.",
    };
  }

  if (targetMode === "external_site") {
    return {
      title: "Manter link externo",
      description: "Use quando o cliente ainda quer mandar o lead para a loja antiga. O produto entra como botão rastreavel, mas a venda final acontece fora da ConnectyHub.",
    };
  }

  if (defaultDestination === "external_site") {
    return {
      title: "Revisão com preferência para links externos",
      description: "A IA vai deixar itens com URL prontos para sair pelo link externo, mas você pode trocar cada item para checkout ConnectyHub antes de publicar.",
    };
  }

  return {
    title: "Revisar antes de publicar",
    description: "Revise os itens e escolha a ação de cada um: venda na loja, agendamento ou site externo.",
  };
}

function formatImportTargetMode(value: SalesCatalogImportTargetMode) {
  if (value === "connectyhub_checkout") return "Checkout ConnectyHub";
  if (value === "external_site") return "Site externo";
  return "Revisao";
}

function formatImportDestination(value: SalesCatalogImportDestination) {
  if (value === "appointment") return "agendamento";
  if (value === "external_site") return "site";
  if (value === "manual_handoff") return "revisar";
  return "checkout";
}

function formatImportJobStatus(value: ClientSalesCatalogImportJob["status"]) {
  if (value === "uploaded") return "recebido";
  if (value === "extracting") return "extraindo";
  if (value === "review_required") return "revisar";
  if (value === "ready_to_publish") return "pronto";
  if (value === "publishing") return "publicando";
  if (value === "published") return "publicado";
  return "falhou";
}

function formatImportItemStatus(value: ClientSalesCatalogImportItem["status"]) {
  if (value === "draft") return "rascunho";
  if (value === "ready") return "pronto";
  if (value === "published") return "publicado";
  if (value === "discarded") return "ignorado";
  return "erro";
}

function formatImageImportStatus(value: NonNullable<ClientSalesCatalogImportItem["imageImportStatus"]>) {
  if (value === "pending") return "pendente";
  if (value === "imported") return "fotos salvas";
  if (value === "skipped") return "sem importação";
  return "falhou";
}

function importJobStatusTone(value: ClientSalesCatalogImportJob["status"]): SalesCatalogTone {
  if (value === "published" || value === "ready_to_publish") return "green";
  if (value === "review_required") return "amber";
  if (value === "failed") return "rose";
  if (value === "publishing" || value === "extracting") return "cyan";
  return "zinc";
}

function importItemStatusTone(value: ClientSalesCatalogImportItem["status"]): SalesCatalogTone {
  if (value === "published" || value === "ready") return "green";
  if (value === "draft") return "amber";
  if (value === "error") return "rose";
  return "zinc";
}

function importDestinationTone(value: SalesCatalogImportDestination): SalesCatalogTone {
  if (value === "external_site") return "violet";
  if (value === "manual_handoff") return "amber";
  return "cyan";
}

function imageImportStatusTone(value: NonNullable<ClientSalesCatalogImportItem["imageImportStatus"]>): SalesCatalogTone {
  if (value === "imported") return "green";
  if (value === "failed") return "rose";
  if (value === "pending") return "cyan";
  return "zinc";
}

function salesDestinationTone(value: SalesCatalogSalesDestination): SalesCatalogTone {
  if (value === "external_site") return "violet";
  if (value === "manual_handoff") return "amber";
  return "cyan";
}

function formatStatus(status: SalesCatalogItemStatus) {
  if (status === "draft") return "rascunho";
  if (status === "archived") return "arquivado";
  return "ativo";
}

function formatReadiness(value: ClientSalesCatalogItem["readiness"]) {
  if (value === "ready") return "pronto";
  if (value === "needs_media") return "sem mídia";
  return "sem descrição";
}

function inventoryTone(status: SalesCatalogStockStatus) {
  if (status === "out_of_stock") return "rose";
  if (status === "on_backorder") return "amber";
  return "green";
}

function formatBytes(value: number) {
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function formatPaymentProviderLabel(provider: string | null | undefined) {
  if (provider === "asaas") return "Asaas";
  if (provider === "pagbank") return "PagBank";
  return "Mercado Pago";
}

function buildSettingsDraft(settings: ClientSalesCatalogSettings | null): SettingsDraft {
  const commerceDefaults = createDefaultSalesCatalogCommerceSettings();

  return {
    businessType: settings?.businessType ?? "simple",
    categoriesText: (settings?.categories ?? []).join("\n"),
    attributes: cloneAttributes(settings?.attributes ?? []),
    storefront: {
      publicDisplayName: settings?.storefront.publicDisplayName ?? "",
      heroTitle: settings?.storefront.heroTitle ?? settings?.storefront.headerText ?? "",
      heroHighlight: settings?.storefront.heroHighlight ?? "",
      heroSubtitle: settings?.storefront.heroSubtitle ?? "",
      headerText: settings?.storefront.headerText ?? "",
      footerText: settings?.storefront.footerText ?? "",
      footerContactText: settings?.storefront.footerContactText ?? "",
      primaryColor: settings?.storefront.primaryColor ?? "#063f2c",
      textColor: settings?.storefront.textColor ?? "#111111",
      buttonColor: settings?.storefront.buttonColor ?? "",
      buttonTextColor: settings?.storefront.buttonTextColor ?? "",
      cardTextColor: settings?.storefront.cardTextColor ?? "",
      offerTextColor: settings?.storefront.offerTextColor ?? "",
      heroTitleColor: settings?.storefront.heroTitleColor ?? "",
      heroHighlightColor: settings?.storefront.heroHighlightColor ?? "",
      categoryStripColor: settings?.storefront.categoryStripColor ?? "",
      categoryIconColor: settings?.storefront.categoryIconColor ?? "",
      bodyFont: settings?.storefront.bodyFont ?? null,
      headingFont: settings?.storefront.headingFont ?? null,
      homeCategoryNames: [...(settings?.storefront.homeCategoryNames ?? [])],
      categoryIcons: { ...(settings?.storefront.categoryIcons ?? {}) },
    },
    trackInventory: settings?.trackInventory ?? false,
    variationMedia: settings?.variationMedia ?? false,
    paymentMethods: clonePaymentMethods(settings?.paymentMethods.length ? settings.paymentMethods : commerceDefaults.paymentMethods),
    pagBank: {
      ...(settings?.pagBank ?? commerceDefaults.pagBank),
      enabledMethods: [...(settings?.pagBank?.enabledMethods ?? commerceDefaults.pagBank.enabledMethods)],
    },
    asaas: {
      ...(settings?.asaas ?? commerceDefaults.asaas),
      enabledMethods: [...(settings?.asaas?.enabledMethods ?? commerceDefaults.asaas.enabledMethods)],
    },
    orderPolicy: { ...(settings?.orderPolicy ?? commerceDefaults.orderPolicy) },
    leadDataPolicy: {
      ...(settings?.leadDataPolicy ?? commerceDefaults.leadDataPolicy),
      requiredFields: [...(settings?.leadDataPolicy.requiredFields ?? commerceDefaults.leadDataPolicy.requiredFields)],
    },
    messageTemplates: { ...(settings?.messageTemplates ?? commerceDefaults.messageTemplates) },
    automationSettings: { ...(settings?.automationSettings ?? commerceDefaults.automationSettings) },
    orderBumps: {
      ...commerceDefaults.orderBumps,
      ...(settings?.orderBumps ?? {}),
      items: (settings?.orderBumps?.items ?? commerceDefaults.orderBumps.items).map((item) => ({ ...item })),
    },
    commerceAgent: {
      ...(settings?.commerceAgent ?? commerceDefaults.commerceAgent),
      surfaces: [...(settings?.commerceAgent?.surfaces ?? commerceDefaults.commerceAgent.surfaces)],
    },
  };
}

function createEmptyCompanyLocationDraft(): CompanyLocationDraft {
  return {
    id: null,
    label: "Unidade principal",
    serviceMode: "public_storefront",
    address: "",
    cep: "",
    city: "",
    region: "",
    mapsUrl: "",
    latitude: "",
    longitude: "",
    isPrimary: true,
    notes: "",
  };
}

function toCompanyLocationDrafts(locations: OrganizationLocation[]): CompanyLocationDraft[] {
  if (locations.length === 0) {
    return [createEmptyCompanyLocationDraft()];
  }

  return locations.map((location, index) => ({
    id: location.id,
    label: location.label || (index === 0 ? "Unidade principal" : `Unidade ${index + 1}`),
    serviceMode: location.serviceMode,
    address: location.address ?? "",
    cep: location.cep ?? "",
    city: location.city ?? "",
    region: location.region ?? "",
    mapsUrl: location.mapsUrl ?? "",
    latitude: location.latitude === null ? "" : String(location.latitude),
    longitude: location.longitude === null ? "" : String(location.longitude),
    isPrimary: location.isPrimary || index === 0,
    notes: location.notes ?? "",
  }));
}

function normalizeCompanyLocationDraftsForSave(drafts: CompanyLocationDraft[]) {
  return normalizeOrganizationLocations(drafts.map((draft) => ({
    id: draft.id,
    label: draft.label,
    serviceMode: draft.serviceMode,
    address: draft.address,
    cep: draft.cep,
    city: draft.city,
    region: draft.region,
    mapsUrl: draft.mapsUrl,
    latitude: draft.latitude,
    longitude: draft.longitude,
    isPrimary: draft.isPrimary,
    notes: draft.notes,
  })));
}

function isCompanyLocationDraftMeaningful(location: CompanyLocationDraft) {
  return Boolean(
    location.address.trim()
      || location.mapsUrl.trim()
      || location.latitude.trim()
      || location.longitude.trim()
      || location.notes.trim()
      || location.serviceMode === "no_fixed_location",
  );
}

function buildShippingDraft(settings: ClientSalesCatalogShippingSettings | null): ShippingDraft {
  const rulesByUf = new Map(defaultSalesCatalogShippingRules.map((rule) => [rule.uf, cloneShippingRule(rule)]));

  for (const rule of settings?.rules ?? []) {
    if (!rulesByUf.has(rule.uf)) continue;

    rulesByUf.set(rule.uf, {
      ...rulesByUf.get(rule.uf)!,
      ...rule,
      services: cloneShippingServices(rule.services.length > 0 ? rule.services : rulesByUf.get(rule.uf)!.services),
    });
  }

  return {
    shippingEnabled: settings?.shippingEnabled ?? Array.from(rulesByUf.values()).some((rule) => rule.active),
    localDeliveryEnabled: settings?.localDeliveryEnabled ?? Boolean(settings?.localDeliveryZones?.some((zone) => zone.active)),
    localPickup: settings?.localPickup ?? false,
    originCep: settings?.originCep ?? "",
    defaultHandlingDays: settings?.defaultHandlingDays !== null && settings?.defaultHandlingDays !== undefined
      ? String(settings.defaultHandlingDays)
      : "",
    rules: brazilianStates.map((state) => rulesByUf.get(state.uf) ?? cloneShippingRule({
      ...state,
      active: false,
      cepStart: null,
      cepEnd: null,
      price: null,
      minDays: null,
      maxDays: null,
      freeShippingThreshold: null,
      services: [],
      notes: null,
    })),
    localDeliveryAuthority: settings?.localDeliveryAuthority ?? "auto",
    localDeliveryZones: cloneLocalDeliveryZones(settings?.localDeliveryZones ?? []),
  };
}

function getCategoryRows(value: string) {
  const rows = value.split("\n").map((row) => row.replace(/\s+/g, " ").trim());
  return rows.length > 0 ? rows : [""];
}

function buildCategoryIconPayload(
  categories: string[],
  categoryIcons: Record<string, SalesCatalogCategoryIconId>,
) {
  const output: Record<string, SalesCatalogCategoryIconId> = {};

  for (const category of categories) {
    output[category] = resolveSalesCatalogCategoryIconId(category, categoryIcons[category]);
  }

  return output;
}

function buildHomeCategoryPayload(categories: string[], homeCategoryNames: string[]) {
  if (homeCategoryNames.length === 0) return [];

  const availableCategoryByKey = new Map(
    categories
      .map(cleanCategoryIconKey)
      .filter(Boolean)
      .map((category) => [normalizeHomeCategoryKey(category), category]),
  );
  const output: string[] = [];
  const seenKeys = new Set<string>();

  for (const categoryName of homeCategoryNames) {
    const key = normalizeHomeCategoryKey(categoryName);
    const category = availableCategoryByKey.get(key);

    if (!category || seenKeys.has(key)) continue;

    output.push(category);
    seenKeys.add(key);

    if (output.length >= 60) break;
  }

  return output;
}

function cleanCategoryIconKey(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 80);
}

function normalizeHomeCategoryKey(value: string) {
  return cleanCategoryIconKey(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getCategoryIconOptionLabel(iconId: SalesCatalogCategoryIconId) {
  return salesCatalogCategoryIconOptions.find((option) => option.id === iconId)?.label ?? "Figurinha";
}

function normalizeIconPickerSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function cloneAttributes(attributes: SalesCatalogAttribute[]) {
  return attributes.map((attribute) => ({
    ...attribute,
    values: [...attribute.values],
  }));
}

function clonePaymentMethods(methods: SalesCatalogPaymentMethod[]) {
  return methods.map((method) => ({ ...method }));
}

function buildEmptySkuDraft(input: {
  index: number;
  title: string;
  price: string;
  salePrice: string;
  inventoryStatus: SalesCatalogSku["stockStatus"];
  stockQuantity: string;
  lowStockThreshold: string;
  weightGrams: string;
  selectedAttributes: SalesCatalogItemAttribute[];
}): SkuDraft {
  const suffix = String(input.index).padStart(2, "0");

  return {
    id: null,
    skuCode: skuCodeInput(`${input.title || "SKU"}-${suffix}`),
    title: input.title,
    attributesText: formatSkuAttributesText(input.selectedAttributes),
    price: input.price,
    salePrice: input.salePrice,
    stockStatus: input.inventoryStatus,
    stockQuantity: input.stockQuantity,
    lowStockThreshold: input.lowStockThreshold,
    weightGrams: input.weightGrams,
    status: "active",
  };
}

function buildSkuDraftFromSku(sku: SalesCatalogSku): SkuDraft {
  return {
    id: sku.id,
    skuCode: sku.skuCode,
    title: sku.title ?? "",
    attributesText: formatSkuAttributesText(sku.attributes),
    price: sku.price ?? "",
    salePrice: sku.salePrice ?? "",
    stockStatus: sku.stockStatus,
    stockQuantity: sku.stockQuantity !== null ? String(sku.stockQuantity) : "",
    lowStockThreshold: sku.lowStockThreshold !== null ? String(sku.lowStockThreshold) : "",
    weightGrams: sku.weightGrams !== null ? String(sku.weightGrams) : "",
    status: sku.status,
  };
}

function serializeSkuDrafts(
  drafts: SkuDraft[],
  fallback: {
    title: string;
    price: string;
    salePrice: string;
    inventoryStatus: SalesCatalogSku["stockStatus"];
    stockQuantity: string;
    lowStockThreshold: string;
    weightGrams: string;
    lengthCm: string;
    widthCm: string;
    heightCm: string;
  },
) {
  return drafts
    .map((sku) => ({
      id: sku.id,
      skuCode: skuCodeInput(sku.skuCode),
      title: cleanInput(sku.title, 120),
      attributes: parseSkuAttributesText(sku.attributesText),
      price: cleanInput(sku.price, 60) ?? cleanInput(fallback.price, 60),
      salePrice: cleanInput(sku.salePrice, 60) ?? cleanInput(fallback.salePrice, 60),
      currency: "BRL",
      stockStatus: sku.stockStatus || fallback.inventoryStatus,
      stockQuantity: parseOptionalNumber(sku.stockQuantity) ?? parseOptionalNumber(fallback.stockQuantity),
      lowStockThreshold: parseOptionalNumber(sku.lowStockThreshold) ?? parseOptionalNumber(fallback.lowStockThreshold),
      weightGrams: parseOptionalNumber(sku.weightGrams) ?? parseOptionalNumber(fallback.weightGrams),
      dimensions: {
        lengthCm: parseOptionalNumber(fallback.lengthCm),
        widthCm: parseOptionalNumber(fallback.widthCm),
        heightCm: parseOptionalNumber(fallback.heightCm),
      },
      mediaIds: [],
      status: sku.status,
    }))
    .filter((sku) => sku.skuCode);
}

function parseSkuAttributesText(value: string): SalesCatalogItemAttribute[] {
  return value
    .split(/[;\n]/g)
    .map((part): SalesCatalogItemAttribute | null => {
      const [name, ...rest] = part.split(":");
      const label = name?.trim();
      const values = sanitizeList(rest.join(":").split(/[|,/]/g));

      if (!label || values.length === 0) return null;

      return {
        id: createAttributeId(label),
        name: label.slice(0, 50),
        values,
      };
    })
    .filter((item): item is SalesCatalogItemAttribute => Boolean(item));
}

function formatSkuAttributesText(attributes: SalesCatalogItemAttribute[]) {
  return attributes
    .filter((attribute) => attribute.values.length > 0)
    .map((attribute) => `${attribute.name}: ${attribute.values.join("/")}`)
    .join("; ");
}

function cloneShippingRule(rule: SalesCatalogShippingRule): SalesCatalogShippingRule {
  return {
    ...rule,
    services: cloneShippingServices(rule.services),
  };
}

function cloneShippingServices(services: SalesCatalogShippingService[]) {
  return services.map((service) => ({
    ...service,
    tiers: service.tiers.map((tier) => ({ ...tier })),
  }));
}

function createLocalDeliveryZone(shape: SalesCatalogLocalDeliveryZoneShape, index: number): SalesCatalogLocalDeliveryZone {
  const idSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    id: `local_zone_${idSuffix}`,
    name: shape === "radius"
      ? `Raio ${index + 1}`
      : shape === "neighborhoods"
        ? `Bairros ${index + 1}`
        : shape === "cep" ? `Faixa de CEP ${index + 1}` : `Mapa ${index + 1}`,
    active: true,
    shape,
    baseAddress: null,
    baseLatitude: null,
    baseLongitude: null,
    radiusKm: shape === "neighborhoods" ? null : 5,
    polygon: [],
    neighborhoods: [],
    cities: [],
    price: null,
    minDays: null,
    maxDays: null,
    freeDeliveryThreshold: null,
    orderMinimum: null,
    notes: null,
  };
}

function cloneLocalDeliveryZones(zones: SalesCatalogLocalDeliveryZone[]) {
  return zones.map((zone) => ({
    ...zone,
    polygon: zone.polygon.map((point) => ({ ...point })),
    neighborhoods: [...zone.neighborhoods],
    cities: [...zone.cities],
  }));
}

function resolveInitialLocalDeliveryZoneId(settings: ClientSalesCatalogShippingSettings | null) {
  return resolvePreferredLocalDeliveryZoneId(settings?.localDeliveryZones ?? []);
}

function resolvePreferredLocalDeliveryZoneId(zones: SalesCatalogLocalDeliveryZone[]) {
  return zones.find((zone) => zone.active)?.id ?? zones[0]?.id ?? "";
}

function formatLocalDeliveryZoneShape(shape: SalesCatalogLocalDeliveryZoneShape) {
  if (shape === "cep") return "Faixa de CEP";
  if (shape === "neighborhoods") return "Bairros e cidades";
  if (shape === "polygon") return "Área desenhada no mapa";
  return "Raio da empresa";
}

function formatLocalDeliveryZoneScope(zone: SalesCatalogLocalDeliveryZone) {
  if (zone.shape === "cep") return `CEP ${zone.cepStart ?? "pendente"} a ${zone.cepEnd ?? "pendente"}`;
  const deadline = formatQuoteDeadline(zone.minDays, zone.maxDays).toLowerCase();
  const price = zone.price ? `taxa ${zone.price}` : "taxa pendente";

  if (zone.shape === "neighborhoods") {
    const places = [...zone.neighborhoods, ...zone.cities].slice(0, 5);
    const scope = places.length > 0 ? places.join(", ") : "bairros/cidades pendentes";
    return `${scope}; ${price}; ${deadline}`;
  }

  if (zone.shape === "polygon") {
    if (zone.polygon.length >= 3) {
      return `${zone.polygon.length} ponto(s) no mapa; ${price}; ${deadline}`;
    }

    const base = zone.baseAddress
      || (isValidCoordinate(zone.baseLatitude, zone.baseLongitude) ? `${coordinateInput(zone.baseLatitude)}, ${coordinateInput(zone.baseLongitude)}` : "base pendente");

    return `Ate ${zone.radiusKm ?? "?"} km de ${base}; ${price}; ${deadline}`;
  }

  const base = zone.baseAddress
    || (isValidCoordinate(zone.baseLatitude, zone.baseLongitude) ? `${coordinateInput(zone.baseLatitude)}, ${coordinateInput(zone.baseLongitude)}` : "base pendente");

  return `Ate ${zone.radiusKm ?? "?"} km de ${base}; ${price}; ${deadline}`;
}

function splitLocalDeliveryList(value: string) {
  return sanitizeList(value.split(/[\n,;]/g));
}

function coordinateInput(value: number | null) {
  return value === null || value === undefined ? "" : String(value);
}

function parseOptionalDecimal(value: string, min: number, max: number) {
  const normalized = value.replace(",", ".").trim();
  if (!normalized) return null;

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;

  return Math.min(max, Math.max(min, parsed));
}

function roundCoordinate(value: number) {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function roundDistanceKm(value: number) {
  return Math.round(value * 10) / 10;
}

function isValidCoordinate(lat: number | null | undefined, lng: number | null | undefined) {
  return typeof lat === "number"
    && Number.isFinite(lat)
    && Math.abs(lat) <= 90
    && typeof lng === "number"
    && Number.isFinite(lng)
    && Math.abs(lng) <= 180;
}

function getLocalDeliveryMapCenter(zone: SalesCatalogLocalDeliveryZone): SalesCatalogGeoPoint {
  if (isValidCoordinate(zone.baseLatitude, zone.baseLongitude)) {
    return { lat: zone.baseLatitude!, lng: zone.baseLongitude! };
  }

  const firstPoint = zone.polygon.find((point) => isValidCoordinate(point.lat, point.lng));
  if (firstPoint) return firstPoint;

  return defaultLocalDeliveryMapCenter;
}

function readGoogleMapsPolygonPath(path: GoogleMapsPath) {
  const points: SalesCatalogGeoPoint[] = [];
  const length = path.getLength();

  for (let index = 0; index < length; index += 1) {
    const point = path.getAt(index);
    points.push({ lat: roundCoordinate(point.lat()), lng: roundCoordinate(point.lng()) });
  }

  return points;
}

function clearLocalDeliveryMapOverlays(overlays: { circle: GoogleMapsCircle | null; polygon: GoogleMapsPolygon | null; listeners: GoogleMapsListener[] }) {
  overlays.listeners.forEach((listener) => listener.remove());
  overlays.listeners = [];

  if (overlays.circle) {
    overlays.circle.setMap(null);
    overlays.circle = null;
  }

  if (overlays.polygon) {
    overlays.polygon.setMap(null);
    overlays.polygon = null;
  }
}

function loadGoogleMapsScript(apiKey: string): Promise<GoogleMapsApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps indisponível fora do navegador."));
  }

  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google);
  }

  const key = apiKey.trim();
  const cached = googleMapsScriptPromises.get(key);
  if (cached) return cached;

  const promise = new Promise<GoogleMapsApi>((resolve, reject) => {
    const scriptId = "connectyhub-google-maps-js";
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    const finish = () => {
      if (window.google?.maps?.Map) {
        resolve(window.google);
      } else {
        reject(new Error("Google Maps não inicializou."));
      }
    };

    window.__connectyhubGoogleMapsLoaded = finish;

    if (existing) {
      existing.addEventListener("load", finish, { once: true });
      existing.addEventListener("error", () => reject(new Error("Google Maps não carregou.")), { once: true });
      return;
    }

    const url = new URL("https://maps.googleapis.com/maps/api/js");
    url.searchParams.set("key", key);
    url.searchParams.set("libraries", "places");
    url.searchParams.set("v", "weekly");
    url.searchParams.set("callback", "__connectyhubGoogleMapsLoaded");

    const script = document.createElement("script");
    script.id = scriptId;
    script.async = true;
    script.defer = true;
    script.src = url.toString();
    script.onerror = () => reject(new Error("Google Maps não carregou."));
    document.head.appendChild(script);
  });

  googleMapsScriptPromises.set(key, promise);
  return promise;
}

function parseLines(value: string) {
  return sanitizeList(value.split(/[\n,;]/g));
}

function sanitizeList(values: string[]) {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    const normalized = value.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!normalized) continue;

    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;

    seen.add(key);
    output.push(normalized);
  }

  return output;
}

function digitsOnly(value: string, maxLength: number) {
  return value.replace(/\D/g, "").slice(0, maxLength);
}

function skuCodeInput(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function cepInput(value: string) {
  const digits = digitsOnly(value, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function cleanCep(value: string | null) {
  const digits = value?.replace(/\D/g, "") ?? "";
  return digits.length === 8 ? digits : null;
}

function decimalInput(value: string, maxLength: number) {
  const normalized = value.replace(/[^\d.,]/g, "").replace(",", ".");
  const [integer = "", decimal = ""] = normalized.split(".");
  const limitedInteger = integer.slice(0, maxLength);

  if (normalized.includes(".")) {
    return `${limitedInteger}.${decimal.slice(0, 2)}`;
  }

  return limitedInteger;
}

function parseOptionalNumber(value: string) {
  const normalized = value.replace(",", ".").trim();
  if (!normalized) return null;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
}

function clampNumber(value: number | null | undefined, min: number, max: number) {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : min;

  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function cleanInput(value: string | null, maxLength: number) {
  const normalized = value?.replace(/\s+/g, " ").trim().slice(0, maxLength) ?? "";
  return normalized || null;
}

function formatQuoteDeadline(minDays: number | null, maxDays: number | null) {
  if (minDays !== null && maxDays !== null) return `${minDays} a ${maxDays} dia(s)`;
  if (minDays !== null) return `A partir de ${minDays} dia(s)`;
  if (maxDays !== null) return `Ate ${maxDays} dia(s)`;
  return "Prazo a combinar";
}

function createAttributeId(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "atributo";
}

function buildSelectedItemAttributes(
  attributes: SalesCatalogAttribute[],
  selected: Record<string, string[]>,
): SalesCatalogItemAttribute[] {
  return attributes
    .map((attribute): SalesCatalogItemAttribute | null => {
      const values = sanitizeList(selected[attribute.id] ?? []);
      if (values.length === 0) return null;

      return {
        id: attribute.id,
        name: attribute.name,
        values,
      };
    })
    .filter((item): item is SalesCatalogItemAttribute => Boolean(item));
}

function hasShippingDetails(item: ClientSalesCatalogItem) {
  const dimensions = item.shipping.dimensions;

  return Boolean(
    item.shipping.weightGrams
      || dimensions.lengthCm
      || dimensions.widthCm
      || dimensions.heightCm
      || item.shipping.profile !== "default"
      || item.shipping.notes,
  );
}

function hasInventoryDetails(item: ClientSalesCatalogItem) {
  return Boolean(
    item.inventory.quantity !== null
      || item.inventory.lowStockThreshold !== null
      || item.inventory.allowBackorder
      || item.inventory.notes,
  );
}

function hasOfferDetails(item: ClientSalesCatalogItem) {
  return Boolean(
    item.offer.salePrice
      || item.offer.saleStartsAt
      || item.offer.saleEndsAt
      || item.offer.couponCode
      || item.offer.couponDescription
      || item.offer.callToAction
      || item.offer.notes,
  );
}

function hasFulfillmentDetails(item: ClientSalesCatalogItem) {
  return Boolean(
    item.fulfillment.mode !== "physical"
      || item.fulfillment.schedulingRequired
      || item.fulfillment.serviceDuration
      || item.fulfillment.deliveryInstructions
      || item.fulfillment.accessInstructions,
  );
}

function formatOfferWindow(item: ClientSalesCatalogItem) {
  if (item.offer.saleStartsAt && item.offer.saleEndsAt) return `${item.offer.saleStartsAt} ate ${item.offer.saleEndsAt}`;
  if (item.offer.saleStartsAt) return `desde ${item.offer.saleStartsAt}`;
  if (item.offer.saleEndsAt) return `ate ${item.offer.saleEndsAt}`;
  return null;
}

function buildPaymentOperationStep(order: ClientSalesCatalogOrder, paymentSession: ClientSalesCatalogPaymentSession | null) {
  const status = paymentSession?.status;

  if (order.paymentStatus === "confirmed" || order.status === "paid" || status === "approved") {
    return {
      label: "Pagamento",
      value: "Confirmado",
      hint: paymentSession?.paidAt ? `Pago em ${formatDateTime(paymentSession.paidAt)}` : order.paymentMethod ?? "Pagamento confirmado",
      tone: "green" as SalesCatalogTone,
    };
  }

  if (order.paymentStatus === "failed" || status === "rejected" || status === "cancelled" || status === "expired" || status === "error") {
    return {
      label: "Pagamento",
      value: "Falhou",
      hint: paymentSession?.failureReason ?? "Gerar novo checkout ou ajustar com o lead",
      tone: "rose" as SalesCatalogTone,
    };
  }

  if (order.paymentStatus === "refunded" || status === "refunded") {
    return {
      label: "Pagamento",
      value: "Reembolsado",
      hint: "Verificar devolucao de estoque e atendimento",
      tone: "violet" as SalesCatalogTone,
    };
  }

  return {
    label: "Pagamento",
    value: paymentSession ? "Aguardando" : "Sem checkout",
    hint: paymentSession ? formatSalesCatalogPaymentSessionStatus(paymentSession.status) : "Gere Pix ou combine pagamento",
    tone: paymentSession ? "cyan" as SalesCatalogTone : "amber" as SalesCatalogTone,
  };
}

function buildInventoryOperationStep(order: ClientSalesCatalogOrder) {
  if (order.inventoryRestoredAt) {
    return {
      label: "Estoque",
      value: "Devolvido",
      hint: `${order.inventoryRestoredItems || 1} item(ns) em ${formatDateTime(order.inventoryRestoredAt)}`,
      tone: "violet" as SalesCatalogTone,
    };
  }

  if (order.inventoryDeductedAt) {
    return {
      label: "Estoque",
      value: "Baixado",
      hint: `${order.inventoryDeductedItems || 1} item(ns) em ${formatDateTime(order.inventoryDeductedAt)}`,
      tone: "green" as SalesCatalogTone,
    };
  }

  if (order.paymentStatus === "confirmed" || order.status === "paid") {
    return {
      label: "Estoque",
      value: "Verificar",
      hint: "Produto sem quantidade rastreada ou baixa pendente",
      tone: "amber" as SalesCatalogTone,
    };
  }

  return {
    label: "Estoque",
    value: "Aguardando",
    hint: "Baixa automática após pagamento confirmado",
    tone: "zinc" as SalesCatalogTone,
  };
}

function buildWhatsappOperationStep(order: ClientSalesCatalogOrder) {
  if (order.paymentWhatsappNotifiedAt) {
    return {
      label: "WhatsApp",
      value: "Cliente avisado",
      hint: `Confirmacao enviada em ${formatDateTime(order.paymentWhatsappNotifiedAt)}`,
      tone: "green" as SalesCatalogTone,
    };
  }

  if (order.paymentStatus === "confirmed" || order.status === "paid") {
    return {
      label: "WhatsApp",
      value: "Acompanhar",
      hint: order.conversationId ? "Confirmacao automática pendente" : "Pedido sem conversa vinculada",
      tone: "amber" as SalesCatalogTone,
    };
  }

  return {
    label: "WhatsApp",
    value: "Aguardando",
    hint: "O lead volta pelo checkout ou conversa original",
    tone: "zinc" as SalesCatalogTone,
  };
}

function buildFulfillmentOperationStep(order: ClientSalesCatalogOrder) {
  if (order.fulfillmentStatus === "fulfilled") {
    return {
      label: "Execucao",
      value: "Concluida",
      hint: "Pedido finalizado",
      tone: "green" as SalesCatalogTone,
    };
  }

  if (order.fulfillmentStatus === "scheduled" || order.fulfillmentStatus === "in_progress") {
    return {
      label: "Execucao",
      value: formatSalesCatalogFulfillmentStatus(order.fulfillmentStatus),
      hint: "Separação, entrega ou atendimento em andamento",
      tone: "cyan" as SalesCatalogTone,
    };
  }

  if (order.fulfillmentStatus === "cancelled" || order.status === "cancelled") {
    return {
      label: "Execucao",
      value: "Cancelada",
      hint: "Verificar estoque, pagamento e repasse",
      tone: "rose" as SalesCatalogTone,
    };
  }

  return {
    label: "Execucao",
    value: order.paymentStatus === "confirmed" || order.status === "paid" ? "Separar" : "Pendente",
    hint: order.paymentStatus === "confirmed" || order.status === "paid" ? "Iniciar preparo do pedido" : "Aguardar pagamento",
    tone: order.paymentStatus === "confirmed" || order.status === "paid" ? "amber" as SalesCatalogTone : "zinc" as SalesCatalogTone,
  };
}

function buildOrderNextStep(order: ClientSalesCatalogOrder, paymentSession: ClientSalesCatalogPaymentSession | null) {
  if (order.status === "cancelled") return "Pedido cancelado. Confira se estoque, pagamento e repasse foram ajustados.";
  if (order.paymentStatus === "failed" || paymentSession?.status === "rejected" || paymentSession?.status === "error") return "Pagamento falhou. Gere novo checkout ou continue o atendimento no WhatsApp.";
  if (order.paymentStatus === "refunded" || paymentSession?.status === "refunded") return "Pagamento reembolsado. Confira devolucao de estoque e comissão.";
  if (order.paymentStatus !== "confirmed" && order.status !== "paid") return paymentSession ? "Aguardando confirmacao do pagamento." : "Gere um checkout ou registre pagamento combinado.";
  if (!order.inventoryDeductedAt && !order.inventoryRestoredAt) return "Pagamento confirmado. Verifique estoque ou produto sem quantidade rastreada.";
  if (!order.paymentWhatsappNotifiedAt) return "Pagamento confirmado. Continue o acompanhamento com o lead no WhatsApp.";
  if (order.fulfillmentStatus === "pending") return "Pedido pronto para separacao, entrega ou execucao.";
  if (order.fulfillmentStatus === "fulfilled") return "Pedido finalizado.";
  return "Pedido em andamento.";
}

function operationToneLabel(tone: SalesCatalogTone) {
  if (tone === "green") return "ok";
  if (tone === "cyan") return "andamento";
  if (tone === "amber") return "acao";
  if (tone === "rose") return "atencao";
  if (tone === "violet") return "ajustado";
  return "pendente";
}

function buildSalesCatalogCheckoutRecords(
  orders: ClientSalesCatalogOrder[],
  paymentSessions: ClientSalesCatalogPaymentSession[],
  abandonedMinutes: number,
): SalesCatalogCheckoutRecord[] {
  const sessionsByOrder = new Map<string, ClientSalesCatalogPaymentSession[]>();

  for (const session of paymentSessions) {
    const current = sessionsByOrder.get(session.orderId) ?? [];
    current.push(session);
    sessionsByOrder.set(session.orderId, current);
  }

  return orders
    .map((order) => {
      const sessions = (sessionsByOrder.get(order.id) ?? [])
        .sort((a, b) => toComparableTimestamp(b.updatedAt ?? b.createdAt) - toComparableTimestamp(a.updatedAt ?? a.createdAt));
      const paymentSession = order.latestPaymentSessionId
        ? sessions.find((session) => session.id === order.latestPaymentSessionId) ?? sessions[0] ?? null
        : sessions[0] ?? null;
      const status = resolveSalesCatalogCheckoutStatus({
        order,
        paymentSession,
        abandonedAfterMinutes: abandonedMinutes,
      });
      const latestAt = pickLatestDate([
        paymentSession?.paidAt,
        paymentSession?.updatedAt,
        paymentSession?.createdAt,
        order.updatedAt,
        order.createdAt,
      ]);
      const amount = parseCurrency(order.total) || parseCurrency(paymentSession?.amount);

      return {
        abandonedMinutes,
        amount,
        customerLabel: order.customerName ?? order.customerPhone ?? "Lead sem nome",
        customerPhone: order.customerPhone,
        latestAt,
        order,
        paymentSession,
        status,
      };
    })
    .sort((a, b) => toComparableTimestamp(b.latestAt) - toComparableTimestamp(a.latestAt));
}

function buildCheckoutStageSummary(records: SalesCatalogCheckoutRecord[]) {
  const summary: Record<SalesCatalogCheckoutStage, { count: number; amount: number }> = {
    abandoned: { count: 0, amount: 0 },
    cancelled: { count: 0, amount: 0 },
    failed: { count: 0, amount: 0 },
    paid: { count: 0, amount: 0 },
    pending: { count: 0, amount: 0 },
    refunded: { count: 0, amount: 0 },
  };

  for (const record of records) {
    summary[record.status.stage].count += 1;
    summary[record.status.stage].amount += record.amount;
  }

  return summary;
}

function buildCommerceSummary(
  orders: ClientSalesCatalogOrder[],
  paymentSessions: ClientSalesCatalogPaymentSession[],
): CommerceSummary {
  const flows = createEmptyCommerceFlowSummaries();
  const flowMap = new Map(flows.map((flow) => [flow.flow, flow]));
  const summary: CommerceSummary = {
    orderCount: orders.length,
    orderAmount: 0,
    approvedPayments: 0,
    approvedAmount: 0,
    pendingPayments: 0,
    pendingAmount: 0,
    failedPayments: 0,
    clientApprovedAmount: 0,
    connectyHubApprovedAmount: 0,
    splitApprovedAmount: 0,
    externalApprovedAmount: 0,
    commissionOrders: 0,
    commissionApprovedAmount: 0,
    flows,
  };

  for (const order of orders) {
    const orderAmount = parseCurrency(order.total);
    const flow = flowMap.get(order.commercialFlowType);

    summary.orderAmount += orderAmount;

    if (order.commissionEligible) {
      summary.commissionOrders += 1;
    }

    if (flow) {
      flow.orders += 1;
      flow.orderAmount += orderAmount;

      if (order.commissionEligible) {
        flow.commissionOrders += 1;
      }

      flow.paymentOwnerType = resolveDominantRevenueOwner(flow.paymentOwnerType, order.revenueOwnerType);
    }
  }

  for (const session of paymentSessions) {
    const amount = parseCurrency(session.amount);
    const flow = flowMap.get(session.commercialFlowType);

    if (isApprovedPaymentSession(session.status)) {
      summary.approvedPayments += 1;
      summary.approvedAmount += amount;

      if (session.paymentOwnerType === "client") {
        summary.clientApprovedAmount += amount;
      } else if (session.paymentOwnerType === "connectyhub") {
        summary.connectyHubApprovedAmount += amount;
      } else if (session.paymentOwnerType === "split") {
        summary.splitApprovedAmount += amount;
      } else {
        summary.externalApprovedAmount += amount;
      }

      if (session.commissionEligible) {
        summary.commissionApprovedAmount += amount;
      }

      if (flow) {
        flow.approvedPayments += 1;
        flow.approvedAmount += amount;

        if (session.commissionEligible) {
          flow.commissionApprovedAmount += amount;
        }
      }
    }

    if (isPendingPaymentSession(session.status)) {
      summary.pendingPayments += 1;
      summary.pendingAmount += amount;

      if (flow) {
        flow.pendingPayments += 1;
        flow.pendingAmount += amount;
      }
    }

    if (isFailedPaymentSession(session.status)) {
      summary.failedPayments += 1;

      if (flow) {
        flow.failedPayments += 1;
      }
    }

    if (flow) {
      flow.paymentOwnerType = resolveDominantRevenueOwner(flow.paymentOwnerType, session.paymentOwnerType);
    }
  }

  return summary;
}

function createEmptyCommerceFlowSummaries(): CommerceFlowSummary[] {
  return (["client_direct", "connectyhub_resale", "connectyhub_direct", "external_marketplace"] as SalesCatalogCommercialFlowType[]).map((flow) => ({
    flow,
    orders: 0,
    orderAmount: 0,
    approvedPayments: 0,
    approvedAmount: 0,
    pendingPayments: 0,
    pendingAmount: 0,
    failedPayments: 0,
    commissionOrders: 0,
    commissionApprovedAmount: 0,
    paymentOwnerType: getDefaultPaymentOwner(flow),
  }));
}

function getDefaultPaymentOwner(flow: SalesCatalogCommercialFlowType): SalesCatalogRevenueOwnerType {
  if (flow === "client_direct") return "client";
  if (flow === "external_marketplace") return "external_provider";
  return "connectyhub";
}

function resolveDominantRevenueOwner(
  current: SalesCatalogRevenueOwnerType,
  next: SalesCatalogRevenueOwnerType,
): SalesCatalogRevenueOwnerType {
  if (current === next) return current;
  if (current === "split" || next === "split") return "split";
  if (current === "connectyhub" || next === "connectyhub") return "connectyhub";
  if (current === "external_provider" || next === "external_provider") return "external_provider";
  return next;
}

function parseCurrency(value: string | null | undefined) {
  if (!value) return 0;

  const stripped = value.replace(/[^\d,.-]/g, "").trim();
  if (!stripped) return 0;

  const hasComma = stripped.includes(",");
  const hasDot = stripped.includes(".");
  const lastComma = stripped.lastIndexOf(",");
  const lastDot = stripped.lastIndexOf(".");
  let normalized = stripped;

  if (hasComma && hasDot) {
    normalized = lastComma > lastDot
      ? stripped.replace(/\./g, "").replace(",", ".")
      : stripped.replace(/,/g, "");
  } else if (hasComma) {
    normalized = stripped.replace(",", ".");
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function pickLatestDate(values: Array<string | null | undefined>) {
  const latest = values
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => toComparableTimestamp(b) - toComparableTimestamp(a))[0];

  return latest ?? null;
}

function toComparableTimestamp(value: string | null | undefined) {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function isApprovedPaymentSession(status: ClientSalesCatalogPaymentSession["status"]) {
  return status === "approved";
}

function isPendingPaymentSession(status: ClientSalesCatalogPaymentSession["status"]) {
  return status === "created" || status === "pending";
}

function isFailedPaymentSession(status: ClientSalesCatalogPaymentSession["status"]) {
  return status === "rejected" || status === "cancelled" || status === "expired" || status === "error";
}

function formatCommercialFlowLabel(flow: SalesCatalogCommercialFlowType) {
  if (flow === "connectyhub_resale") return "Revenda CH";
  if (flow === "connectyhub_direct") return "Venda direta CH";
  if (flow === "external_marketplace") return "Marketplace externo";
  return "Venda própria";
}

function formatCommercialFlowDescription(flow: SalesCatalogCommercialFlowType) {
  if (flow === "connectyhub_resale") return "Produto ConnectyHub vendido pelo cliente";
  if (flow === "connectyhub_direct") return "Produto ConnectyHub vendido sem afiliado";
  if (flow === "external_marketplace") return "Produto de parceiro externo";
  return "Produto próprio do cliente";
}

function commercialFlowTone(flow: SalesCatalogCommercialFlowType): SalesCatalogTone {
  if (flow === "connectyhub_resale") return "cyan";
  if (flow === "connectyhub_direct") return "violet";
  if (flow === "external_marketplace") return "amber";
  return "green";
}

function formatRevenueOwnerLabel(owner: SalesCatalogRevenueOwnerType) {
  if (owner === "connectyhub") return "Recebe CH";
  if (owner === "split") return "Repasse dividido";
  if (owner === "external_provider") return "Recebe parceiro";
  return "Recebe cliente";
}

function revenueOwnerTone(owner: SalesCatalogRevenueOwnerType): SalesCatalogTone {
  if (owner === "connectyhub") return "cyan";
  if (owner === "split") return "amber";
  if (owner === "external_provider") return "violet";
  return "green";
}

function checkoutStageTone(stage: SalesCatalogCheckoutStage): SalesCatalogTone {
  if (stage === "paid") return "green";
  if (stage === "pending") return "cyan";
  if (stage === "abandoned") return "amber";
  if (stage === "failed") return "rose";
  if (stage === "refunded") return "violet";
  return "zinc";
}

function orderStatusTone(status: SalesCatalogOrderStatus): SalesCatalogTone {
  if (status === "paid" || status === "delivered") return "green";
  if (status === "pending_payment" || status === "in_preparation" || status === "shipped") return "cyan";
  if (status === "needs_human" || status === "draft") return "amber";
  if (status === "cancelled") return "rose";
  return "zinc";
}

function paymentStatusTone(status: SalesCatalogPaymentStatus): SalesCatalogTone {
  if (status === "confirmed") return "green";
  if (status === "proof_sent") return "cyan";
  if (status === "failed" || status === "refunded") return "rose";
  return "amber";
}

function fulfillmentStatusTone(status: SalesCatalogFulfillmentStatus): SalesCatalogTone {
  if (status === "fulfilled") return "green";
  if (status === "scheduled" || status === "in_progress") return "cyan";
  if (status === "cancelled") return "rose";
  return "amber";
}

function paymentSessionTone(status: SalesCatalogPaymentSessionStatus): SalesCatalogTone {
  if (status === "approved") return "green";
  if (status === "pending" || status === "created") return "cyan";
  if (status === "rejected" || status === "cancelled" || status === "expired" || status === "error") return "rose";
  if (status === "refunded") return "violet";
  return "amber";
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDimensions(item: ClientSalesCatalogItem) {
  const dimensions = [
    item.shipping.dimensions.lengthCm ? `${item.shipping.dimensions.lengthCm}C` : "",
    item.shipping.dimensions.widthCm ? `${item.shipping.dimensions.widthCm}L` : "",
    item.shipping.dimensions.heightCm ? `${item.shipping.dimensions.heightCm}A` : "",
  ].filter(Boolean);

  return dimensions.length > 0 ? `${dimensions.join(" x ")} cm` : null;
}
