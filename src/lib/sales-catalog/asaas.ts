import "server-only";
import { parseCheckoutAddress } from "./checkout-customer";
import { compactPlatformBillingReference } from "@/lib/billing/payment-reference";
import { ensureSharedAsaasWebhook, loadSharedAsaasWebhook } from "./asaas-shared-webhook";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  decryptCredentialValue,
  encryptCredentialValue,
  hashCredentialValue,
  previewCredentialValue,
} from "@/lib/security/credentials-crypto";
import type { SalesCatalogPaymentSessionStatus } from "./shared";

type JsonRecord = Record<string, unknown>;

export type AsaasMode = "production" | "sandbox";

type PlatformCredentialRow = {
  env_name: string;
  encrypted_value: string | null;
};

type AsaasIntegrationSecrets = {
  id: string;
  organizationId: string;
  accessToken: string;
  mode: AsaasMode;
  accountLabel: string | null;
  providerAccountId: string | null;
  webhookSecret: string | null;
  webhookUrl: string | null;
  metadata: JsonRecord;
};

type AsaasCustomerResponse = {
  object?: string;
  id?: string;
  dateCreated?: string;
  name?: string;
  email?: string;
  phone?: string;
  mobilePhone?: string;
  cpfCnpj?: string;
  deleted?: boolean;
  errors?: AsaasErrorItem[];
};

type AsaasWebhookResponse = {
  id?: string;
  name?: string;
  url?: string;
  email?: string;
  enabled?: boolean;
  interrupted?: boolean;
  apiVersion?: number;
  authToken?: string;
  sendType?: string;
  events?: string[];
  errors?: AsaasErrorItem[];
};

type AsaasWebhookListResponse = {
  data?: AsaasWebhookResponse[];
  totalCount?: number;
  limit?: number;
  offset?: number;
  hasMore?: boolean;
  errors?: AsaasErrorItem[];
};

export type AsaasPaymentResponse = {
  object?: string;
  id?: string;
  dateCreated?: string;
  customer?: string;
  subscription?: string | null;
  installment?: string | null;
  checkoutSession?: string | null;
  paymentLink?: string | null;
  value?: number;
  netValue?: number;
  originalValue?: number | null;
  interestValue?: number | null;
  description?: string;
  billingType?: string;
  status?: string;
  dueDate?: string;
  originalDueDate?: string;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
  installmentNumber?: number | null;
  invoiceUrl?: string | null;
  bankSlipUrl?: string | null;
  transactionReceiptUrl?: string | null;
  externalReference?: string | null;
  deleted?: boolean;
  anticipated?: boolean;
  anticipable?: boolean;
  creditDate?: string | null;
  estimatedCreditDate?: string | null;
  errors?: AsaasErrorItem[];
};

export type AsaasCheckoutResponse = {
  id?: string;
  url?: string;
  link?: string;
  checkoutUrl?: string;
  status?: string;
  externalReference?: string | null;
  subscription?: string | AsaasSubscriptionResponse | null;
  errors?: AsaasErrorItem[];
};

export type AsaasSubscriptionResponse = {
  object?: string;
  id?: string;
  dateCreated?: string;
  customer?: string;
  paymentLink?: string | null;
  value?: number;
  nextDueDate?: string | null;
  cycle?: string | null;
  description?: string | null;
  billingType?: string | null;
  deleted?: boolean;
  status?: string | null;
  externalReference?: string | null;
  errors?: AsaasErrorItem[];
};

export type AsaasPixQrCodeResponse = {
  encodedImage?: string;
  payload?: string;
  expirationDate?: string;
  success?: boolean;
  errors?: AsaasErrorItem[];
};

type AsaasErrorItem = {
  code?: string;
  description?: string;
  message?: string;
};

export type AsaasPaymentData = {
  status: SalesCatalogPaymentSessionStatus;
  providerStatus: string | null;
  providerStatusDetail: string | null;
  providerPaymentId: string | null;
  providerCustomerId: string | null;
  paidAt: string | null;
  pixQrCode: string | null;
  pixQrCodeBase64: string | null;
  pixTicketUrl: string | null;
  pixExpirationDate: string | null;
};

export type AsaasCustomerInput = {
  accessToken: string;
  mode?: AsaasMode | null;
  apiBaseUrl?: string | null;
  name?: string | null;
  cpfCnpj?: string | null;
  email?: string | null;
  phone?: string | null;
  mobilePhone?: string | null;
  postalCode?: string | null;
  address?: string | null;
  addressNumber?: string | null;
  complement?: string | null;
  province?: string | null;
  externalReference?: string | null;
  notificationDisabled?: boolean | null;
};

export type AsaasPixPaymentInput = {
  accessToken: string;
  mode?: AsaasMode | null;
  apiBaseUrl?: string | null;
  amount: number;
  description: string;
  externalReference: string;
  payerName?: string | null;
  payerDocument?: string | null;
  payerEmail?: string | null;
  payerPhone?: string | null;
  payerZipCode?: string | null;
  payerAddress?: string | null;
  dueDate?: string | null;
  idempotencyKey?: string | null;
  items?: Array<{
    id?: string | null;
    title?: string | null;
    skuCode?: string | null;
    quantity?: number | null;
    unitPrice?: string | number | null;
    salePrice?: string | number | null;
    total?: string | number | null;
  }>;
};

export type AsaasCheckoutBillingType = "CREDIT_CARD" | "PIX" | "BOLETO";
export type AsaasCheckoutChargeType = "DETACHED" | "INSTALLMENT" | "RECURRENT";
export type AsaasSubscriptionCycle = "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMIANNUALLY" | "YEARLY";

export type AsaasCheckoutInput = Omit<AsaasPixPaymentInput, "dueDate"> & {
  billingTypes?: AsaasCheckoutBillingType[] | null;
  chargeTypes?: AsaasCheckoutChargeType[] | null;
  subscription?: {
    cycle: AsaasSubscriptionCycle;
    nextDueDate?: string | null;
    endDate?: string | null;
  } | null;
  minutesToExpire?: number | null;
  maxInstallmentCount?: number | null;
  successUrl?: string | null;
  cancelUrl?: string | null;
  expiredUrl?: string | null;
};

export type AsaasPlatformBillingConfig = {
  accessToken: string;
  mode: AsaasMode;
  accountId: string | null;
  webhookSecret: string | null;
  webhookUrl: string;
  webhookEmail: string | null;
  apiBaseUrl: string | null;
};

const asaasProviderId = "asaas";
const asaasPlatformIntegrationId = "asaas";
const asaasAffiliateCredentialNames = ["ASAAS_AFFILIATE_URL", "NEXT_PUBLIC_ASAAS_AFFILIATE_URL"];
const asaasPlatformBillingWebhookTokenNames = ["ASAAS_PLATFORM_WEBHOOK_TOKEN", "ASAAS_WEBHOOK_TOKEN"];
const asaasPaymentWebhookEvents = [
  "PAYMENT_CREATED",
  "PAYMENT_UPDATED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_RECEIVED",
  "PAYMENT_AUTHORIZED",
  "PAYMENT_OVERDUE",
  "PAYMENT_DELETED",
  "PAYMENT_RESTORED",
  "PAYMENT_REFUNDED",
  "PAYMENT_PARTIALLY_REFUNDED",
  "PAYMENT_REFUND_IN_PROGRESS",
  "PAYMENT_REFUND_DENIED",
  "PAYMENT_CHARGEBACK_REQUESTED",
  "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_AWAITING_CHARGEBACK_REVERSAL",
  "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED",
  "PAYMENT_AWAITING_RISK_ANALYSIS",
  "PAYMENT_APPROVED_BY_RISK_ANALYSIS",
  "PAYMENT_REPROVED_BY_RISK_ANALYSIS",
  "PAYMENT_BANK_SLIP_CANCELLED",
  "PAYMENT_DUNNING_REQUESTED",
  "PAYMENT_DUNNING_RECEIVED",
  "PAYMENT_SPLIT_CANCELLED",
  "PAYMENT_SPLIT_DIVERGENCE_BLOCK",
  "PAYMENT_SPLIT_DIVERGENCE_BLOCK_FINISHED",
  "PAYMENT_SPLIT_DONE",
];
const asaasPlatformBillingWebhookEvents = [
  "PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CREATED",
  "PIX_AUTOMATIC_RECURRING_AUTHORIZATION_ACTIVATED",
  "PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CANCELLED",
  "PIX_AUTOMATIC_RECURRING_AUTHORIZATION_EXPIRED",
  "PIX_AUTOMATIC_RECURRING_AUTHORIZATION_REFUSED",
  "PIX_AUTOMATIC_RECURRING_PAYMENT_INSTRUCTION_CREATED",
  "PIX_AUTOMATIC_RECURRING_PAYMENT_INSTRUCTION_SCHEDULED",
  "PIX_AUTOMATIC_RECURRING_PAYMENT_INSTRUCTION_REFUSED",
  "PIX_AUTOMATIC_RECURRING_PAYMENT_INSTRUCTION_CANCELLED",
  "CHECKOUT_CREATED",
  "CHECKOUT_PAID",
  "CHECKOUT_CANCELED",
  "CHECKOUT_EXPIRED",
  "SUBSCRIPTION_CREATED",
  "SUBSCRIPTION_UPDATED",
  "SUBSCRIPTION_INACTIVATED",
  "SUBSCRIPTION_DELETED",
  ...asaasPaymentWebhookEvents,
];

export function buildAsaasWebhookUrl() {
  return `${getAppBaseUrl()}/api/webhooks/asaas`;
}

export function buildAsaasPlatformBillingWebhookUrl() {
  return `${getAppBaseUrl()}/api/webhooks/asaas/platform-billing`;
}

export function buildAsaasPlatformBillingReturnUrl(subscriptionId: string, status: "success" | "cancel" | "expired") {
  const url = new URL(`${getAppBaseUrl()}/dashboard/planos/checkout/${encodeURIComponent(subscriptionId)}`);
  url.searchParams.set("billing", `asaas_${status}`);
  return url.toString();
}

export function buildAsaasAffiliateLandingUrl(input: { companyId?: string | null; configuredUrl?: string | null } = {}) {
  const configured = input.configuredUrl?.trim()
    || process.env.ASAAS_AFFILIATE_URL?.trim()
    || process.env.NEXT_PUBLIC_ASAAS_AFFILIATE_URL?.trim()
    || "https://www.asaas.com/";
  const url = createSafeAsaasAffiliateUrl(configured);

  url.searchParams.set("utm_source", url.searchParams.get("utm_source") ?? "connectyhub");
  url.searchParams.set("utm_medium", url.searchParams.get("utm_medium") ?? "integration");
  url.searchParams.set("utm_campaign", url.searchParams.get("utm_campaign") ?? "asaas_connect");
  if (input.companyId) {
    url.searchParams.set("company_id", input.companyId);
  }

  return url.toString();
}

export async function resolveAsaasAffiliateLandingUrl(input: {
  client?: SupabaseClient;
  companyId?: string | null;
} = {}) {
  const configuredUrl = await loadAsaasPlatformCredential(input.client, asaasAffiliateCredentialNames);
  return buildAsaasAffiliateLandingUrl({
    companyId: input.companyId,
    configuredUrl,
  });
}

export async function loadAsaasPlatformBillingConfig(input: {
  client?: SupabaseClient;
} = {}): Promise<AsaasPlatformBillingConfig> {
  const [
    accessToken,
    modeValue,
    accountId,
    webhookSecret,
    webhookUrl,
    webhookEmail,
    apiBaseUrl,
  ] = await Promise.all([
    loadAsaasPlatformCredential(input.client, ["ASAAS_PLATFORM_API_KEY", "ASAAS_API_KEY", "ASAAS_ACCESS_TOKEN"]),
    loadAsaasPlatformCredential(input.client, ["ASAAS_PLATFORM_MODE", "ASAAS_ENVIRONMENT"]),
    loadAsaasPlatformCredential(input.client, ["ASAAS_PLATFORM_ACCOUNT_ID"]),
    loadAsaasPlatformCredential(input.client, asaasPlatformBillingWebhookTokenNames),
    loadAsaasPlatformCredential(input.client, ["ASAAS_PLATFORM_WEBHOOK_URL"]),
    loadAsaasPlatformCredential(input.client, ["ASAAS_WEBHOOK_ALERT_EMAIL"]),
    loadAsaasPlatformCredential(input.client, ["ASAAS_API_BASE_URL"]),
  ]);
  const normalizedAccessToken = normalizeAsaasAccessToken(accessToken);

  if (!normalizedAccessToken) {
    throw new Error("Configure a API Key Asaas da ConnectyHub para cobrar planos.");
  }

  return {
    accessToken: normalizedAccessToken,
    mode: modeValue === "sandbox" ? "sandbox" : "production",
    accountId: accountId || null,
    webhookSecret: webhookSecret || null,
    webhookUrl: webhookUrl || buildAsaasPlatformBillingWebhookUrl(),
    webhookEmail: webhookEmail || null,
    apiBaseUrl: apiBaseUrl || null,
  };
}

export async function loadAsaasPlatformBillingWebhookToken(input: {
  client?: SupabaseClient;
} = {}) {
  const config = await loadAsaasPlatformBillingConfig(input);
  return config.webhookSecret;
}

export async function ensureAsaasPlatformBillingWebhook(input: {
  client?: SupabaseClient;
} = {}) {
  const config = await loadAsaasPlatformBillingConfig(input);

  if (!config.webhookSecret) {
    throw new Error("Configure ASAAS_PLATFORM_WEBHOOK_TOKEN para validar webhooks de billing Asaas.");
  }

  return ensureAsaasPaymentWebhook({
    accessToken: config.accessToken,
    mode: config.mode,
    apiBaseUrl: config.apiBaseUrl,
    url: config.webhookUrl,
    authToken: config.webhookSecret,
    email: config.webhookEmail,
    name: "ConnectyHub - Billing",
    events: asaasPlatformBillingWebhookEvents,
  });
}

export async function saveAsaasPaymentIntegration(input: {
  client: SupabaseClient;
  organizationId: string;
  accessToken: string;
  mode?: AsaasMode | null;
  actorId?: string | null;
  webhookEmail?: string | null;
}) {
  const accessToken = normalizeAsaasAccessToken(input.accessToken);

  if (!accessToken) {
    throw new Error("Informe a API Key do Asaas para conectar a conta.");
  }

  const mode = input.mode === "sandbox" ? "sandbox" : "production";
  const account = await validateAsaasAccessToken({ accessToken, mode });
  const now = new Date().toISOString();
  const webhookUrl = buildAsaasWebhookUrl();
  const proposedSecret = createAsaasWebhookSecret();
  const webhookInput: Parameters<typeof createAsaasPaymentWebhook>[0] = {
    accessToken,
    mode,
    url: webhookUrl,
    authToken: proposedSecret,
    email: input.webhookEmail,
  };
  let webhook = await findAsaasPaymentWebhook(webhookInput);
  const reused = Boolean(webhook);
  if (!webhook) {
    try { webhook = await createAsaasPaymentWebhookWithEmailFallback(webhookInput); }
    catch (error) {
      if (!isAsaasDuplicateWebhookError(error)) throw error;
      webhook = await findAsaasPaymentWebhook(webhookInput);
      if (!webhook) throw error;
    }
  }
  if (!webhook.id) throw new Error("Asaas não retornou o identificador do webhook.");
  const webhookSecret = await ensureSharedAsaasWebhook(input.client,
    { mode, webhookId: webhook.id, url: webhookUrl }, proposedSecret);
  // Publish only the persisted canonical token, including during concurrent
  // connects. A provisioning failure must not replace a working tenant record.
  let configured: AsaasWebhookResponse;
  try { configured = await updateAsaasPaymentWebhook({ ...webhookInput, authToken: webhookSecret, webhookId: webhook.id }); }
  catch (error) {
    if (!webhookInput.email || !isAsaasInvalidEmailError(error)) throw error;
    configured = await updateAsaasPaymentWebhook({ ...webhookInput, email: null, authToken: webhookSecret, webhookId: webhook.id });
  }
  const webhookProvisioning = { ok: true, id: webhook.id, reused, error: null,
    events: configured.events ?? webhook.events ?? null };
  const accountLabel = account.label ?? previewCredentialValue(accessToken);
  const providerAccountId = account.id ?? account.walletId ?? null;
  const { data, error } = await input.client
    .from("sales_catalog_payment_integrations")
    .upsert({
      organization_id: input.organizationId,
      provider: asaasProviderId,
      mode,
      status: "connected",
      account_label: accountLabel,
      provider_account_id: providerAccountId,
      access_token_encrypted: encryptCredentialValue(accessToken),
      access_token_hash: hashCredentialValue(accessToken),
      refresh_token_encrypted: null,
      refresh_token_hash: null,
      token_type: "api_key",
      token_scope: "customers payments pix checkouts webhooks",
      token_expires_at: null,
      webhook_secret_encrypted: encryptCredentialValue(webhookSecret),
      webhook_secret_hash: hashCredentialValue(webhookSecret),
      webhook_url: webhookUrl,
      last_error: webhookProvisioning.ok ? null : webhookProvisioning.error,
      connected_at: now,
      metadata: {
        connected_by: input.actorId ?? null,
        connected_at: now,
        auth_type: "api_key",
        account_status: account.status,
        account_label: accountLabel,
        wallet_id: account.walletId,
        has_active_pix_key: account.hasActivePixKey,
        pix_key_count: account.pixKeyCount,
        pix_without_key_supported_but_transitional: true,
        webhook_provider_id: webhookProvisioning.id,
        webhook_provisioned: webhookProvisioning.ok,
        webhook_reused: webhookProvisioning.reused,
        webhook_provision_error: webhookProvisioning.error,
        webhook_events: webhookProvisioning.events,
        provider_docs: "https://docs.asaas.com/docs/cobrancas-via-pix",
      },
      updated_at: now,
    }, { onConflict: "organization_id,provider" })
    .select("id, organization_id, provider, mode, status, account_label, provider_account_id, public_key, access_token_encrypted, refresh_token_encrypted, token_scope, token_expires_at, connected_at, last_error, webhook_secret_encrypted, webhook_url, metadata, created_at, updated_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel salvar a conexao Asaas.");
  }

  return data;
}

export async function disconnectAsaasPaymentIntegration(input: {
  client: SupabaseClient;
  organizationId: string;
  actorId?: string | null;
}) {
  const { data, error } = await input.client
    .from("sales_catalog_payment_integrations")
    .update({
      status: "disabled",
      access_token_encrypted: null,
      access_token_hash: null,
      refresh_token_encrypted: null,
      refresh_token_hash: null,
      token_expires_at: null,
      webhook_secret_encrypted: null,
      webhook_secret_hash: null,
      last_error: null,
      metadata: {
        disconnected_by: input.actorId ?? null,
        disconnected_at: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", input.organizationId)
    .eq("provider", asaasProviderId)
    .select("id, organization_id, provider, mode, status, account_label, provider_account_id, public_key, access_token_encrypted, refresh_token_encrypted, token_scope, token_expires_at, connected_at, last_error, webhook_secret_encrypted, webhook_url, metadata, created_at, updated_at")
    .maybeSingle();

  if (error) {
    throw new Error(`Nao foi possivel desconectar Asaas: ${error.message}`);
  }

  if (!data) {
    throw new Error("Nenhuma conexao Asaas encontrada para esta empresa.");
  }

  return data;
}

export async function loadAsaasIntegrationSecrets(
  client: SupabaseClient,
  organizationId: string,
): Promise<AsaasIntegrationSecrets | null> {
  const { data, error } = await client
    .from("sales_catalog_payment_integrations")
    .select("id, organization_id, mode, status, account_label, provider_account_id, access_token_encrypted, webhook_secret_encrypted, webhook_url, metadata")
    .eq("organization_id", organizationId)
    .eq("provider", asaasProviderId)
    .maybeSingle<{
      id: string;
      organization_id: string;
      mode: string | null;
      status: string | null;
      account_label: string | null;
      provider_account_id: string | null;
      access_token_encrypted: string | null;
      webhook_secret_encrypted: string | null;
      webhook_url: string | null;
      metadata: JsonRecord | null;
    }>();

  if (error || !data || data.status !== "connected" || !data.access_token_encrypted) {
    return null;
  }

  const webhookId = readString(data.metadata?.webhook_provider_id);
  const sharedSecret = webhookId && data.webhook_url
    ? await loadSharedAsaasWebhook(client, { mode: data.mode === "sandbox" ? "sandbox" : "production", webhookId, url: data.webhook_url })
    : null;
  return {
    id: data.id,
    organizationId: data.organization_id,
    accessToken: decryptCredentialValue(data.access_token_encrypted),
    mode: data.mode === "sandbox" ? "sandbox" : "production",
    accountLabel: data.account_label,
    providerAccountId: data.provider_account_id,
    webhookSecret: sharedSecret ?? (data.webhook_secret_encrypted ? decryptCredentialValue(data.webhook_secret_encrypted) : null),
    webhookUrl: data.webhook_url,
    metadata: data.metadata ?? {},
  };
}

export async function ensureAsaasAccessToken(input: {
  client: SupabaseClient;
  organizationId: string;
}) {
  const secrets = await loadAsaasIntegrationSecrets(input.client, input.organizationId);

  if (!secrets) {
    throw new Error("Conecte uma conta Asaas para gerar cobranca automatica.");
  }

  return secrets;
}

/** Whether a failed Pix operation could already have created a charge. */
export type AsaasPaymentRecovery = {
  safe_to_retry: boolean;
  stage: "customer_lookup" | "customer_create" | "payment_create" | "pix_qr_code";
  category: "validation" | "integration" | "unknown";
  field?: "customer_document" | "customer_name" | "customer_email" | "customer_phone" | "billing_address";
};

/** Read only our bounded recovery contract; never pass a provider body to the agent. */
export function readAsaasPaymentRecovery(value: unknown): AsaasPaymentRecovery | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  if (typeof entry.safe_to_retry !== "boolean"
    || !["customer_lookup", "customer_create", "payment_create", "pix_qr_code"].includes(String(entry.stage))
    || !["validation", "integration", "unknown"].includes(String(entry.category))) return null;
  if (entry.field !== undefined && !["customer_document", "customer_name", "customer_email", "customer_phone", "billing_address"].includes(String(entry.field))) return null;
  if (entry.field !== undefined && entry.category !== "validation") return null;
  if (entry.stage === "pix_qr_code" && entry.safe_to_retry) return null;
  return { safe_to_retry: entry.safe_to_retry, stage: entry.stage as AsaasPaymentRecovery["stage"],
    category: entry.category as AsaasPaymentRecovery["category"],
    ...(entry.field ? { field: entry.field as AsaasPaymentRecovery["field"] } : {}) };
}

export function readAsaasPixSessionRecovery(session: {
  provider?: unknown; method?: unknown; status?: unknown; provider_status?: unknown;
  provider_payment_id?: unknown; failure_reason?: unknown; metadata?: unknown;
}): AsaasPaymentRecovery | null {
  if (session.provider !== "asaas" || session.method !== "pix") return null;
  const metadata = session.metadata && typeof session.metadata === "object" ? session.metadata as Record<string, unknown> : {};
  const recovery = readAsaasPaymentRecovery(metadata.payment_recovery);
  if (recovery) return recovery;
  // Legacy evidence is deliberately exact: the document is submitted only to
  // /customers in this Pix adapter, before /payments is called. A missing payment
  // ID or a generic gateway_error alone cannot establish this outcome.
  const invalidDocument = "O CPF/CNPJ informado é inválido.";
  if (metadata.payment_recovery === undefined && session.status === "error" && session.provider_status === "gateway_error"
    && session.provider_payment_id === null && metadata.gateway_request_inflight === true
    && session.failure_reason === invalidDocument && metadata.gateway_error === invalidDocument) {
    return { safe_to_retry: true, stage: "customer_create", category: "validation", field: "customer_document" };
  }
  return null;
}

export class AsaasPixCreationError extends Error {
  public readonly paymentRecovery: AsaasPaymentRecovery;
  constructor(message: string, public readonly safeToRetry: boolean, public readonly providerPaymentId: string | null = null,
    recovery?: Omit<AsaasPaymentRecovery, "safe_to_retry">) {
    super(message);
    this.name = "AsaasPixCreationError";
    this.safeToRetry = safeToRetry && !providerPaymentId && recovery?.stage !== "pix_qr_code";
    this.paymentRecovery = { safe_to_retry: this.safeToRetry, stage: recovery?.stage ?? "payment_create",
      category: recovery?.category ?? "unknown", ...(recovery?.field ? { field: recovery.field } : {}) };
  }
}

class AsaasRequestError extends Error {
  constructor(message: string, public readonly httpStatus: number,
    public readonly recovery: Pick<AsaasPaymentRecovery, "category" | "field"> = { category: "unknown" }) { super(message); }
}

function classifyAsaasRequestRecovery(status: number, body: unknown): Pick<AsaasPaymentRecovery, "category" | "field"> {
  const category = [400, 422].includes(status) ? "validation" : [401, 403, 404].includes(status) ? "integration" : "unknown";
  if (category !== "validation") return { category };
  const errors = body && typeof body === "object" && "errors" in body && Array.isArray(body.errors) ? body.errors : [];
  const fields = new Set<NonNullable<AsaasPaymentRecovery["field"]>>();
  for (const error of errors) {
    if (!error || typeof error !== "object") continue;
    const code = "code" in error ? error.code : null;
    if (code === "invalid_cpfCnpj") fields.add("customer_document");
    // Asaas also returns invalid_object for an invalid customer field. Descriptions
    // may contain private values: classify a known field, then discard the text.
    if (code !== "invalid_object") continue;
    const text = ("description" in error && typeof error.description === "string" ? error.description : "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (!/\b(?:invalid[oa]|obrigatori[oa]|informe|informar)\b/.test(text)) continue;
    if (/\b(?:cpf|cnpj)\b/.test(text)) fields.add("customer_document");
    else if (/\be-?mail\b/.test(text)) fields.add("customer_email");
    else if (/\b(?:telefone|celular)\b/.test(text)) fields.add("customer_phone");
    else if (/\b(?:cep|endereco)\b/.test(text)) fields.add("billing_address");
    else if (/\bnome\b/.test(text)) fields.add("customer_name");
  }
  return { category, ...(fields.size === 1 ? { field: [...fields][0] } : {}) };
}

function asaasPixRecoveryMessage(recovery: Pick<AsaasPaymentRecovery, "category" | "field">) {
  if (recovery.category === "validation") {
    const label = recovery.field === "customer_document" ? "o CPF ou CNPJ" : recovery.field === "customer_email" ? "o e-mail"
      : recovery.field === "customer_name" ? "o nome completo" : recovery.field === "customer_phone" ? "o telefone"
        : recovery.field === "billing_address" ? "o endereço com CEP" : "os dados do cadastro";
    return `Não foi possível preparar o Pix. Confira ${label} antes de tentar novamente.`;
  }
  return recovery.category === "integration" ? "Não foi possível preparar o Pix. A configuração do pagamento precisa ser conferida."
    : "Não foi possível preparar o Pix. Aguarde antes de tentar novamente.";
}

export async function createAsaasPixPayment(input: AsaasPixPaymentInput) {
  const externalReference = compactPlatformBillingReference(input.externalReference);
  const customer = await createAsaasCustomer({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    name: input.payerName,
    cpfCnpj: input.payerDocument,
    email: input.payerEmail,
    mobilePhone: input.payerPhone,
    postalCode: input.payerZipCode,
    ...parseAsaasAddress(input.payerAddress),
    externalReference,
    notificationDisabled: true,
  }).catch((error: unknown) => {
    // Looking up/creating a customer cannot create a payment.
    const recovery = error instanceof AsaasRequestError ? error.recovery : { category: "unknown" as const };
    throw new AsaasPixCreationError(asaasPixRecoveryMessage(recovery), true, null, { ...recovery, stage: "customer_create" });
  });
  const dueDate = input.dueDate ?? formatAsaasDueDate(new Date());
  const payment = await requestAsaas<AsaasPaymentResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: "/payments",
    method: "POST",
    idempotencyKey: input.idempotencyKey,
    payload: {
      customer: customer.id,
      billingType: "PIX",
      value: normalizeAsaasAmount(input.amount),
      dueDate,
      description: sanitizeAsaasText(input.description, 500) ?? "Pedido ConnectyHub",
      externalReference,
    },
    fallbackMessage: "Nao foi possivel gerar Pix no Asaas.",
  }).catch((error: unknown) => {
    const definitive = error instanceof AsaasRequestError && [400, 401, 403, 404, 422].includes(error.httpStatus);
    const recovery = error instanceof AsaasRequestError ? error.recovery : { category: "unknown" as const };
    throw new AsaasPixCreationError(definitive ? asaasPixRecoveryMessage(recovery) : "Pix em conferência. Aguarde antes de tentar novamente.",
      definitive, null, { ...recovery, stage: "payment_create" });
  });
  if (!payment.id) throw new AsaasPixCreationError("Pix em conferência. Aguarde antes de tentar novamente.", false);
  const pixQrCode = payment.id
    ? await getAsaasPixQrCode({
        accessToken: input.accessToken,
        mode: input.mode,
        apiBaseUrl: input.apiBaseUrl,
        paymentId: payment.id,
      }).catch(() => {
        throw new AsaasPixCreationError("O Pix foi criado, mas o código ainda está em conferência. Aguarde alguns instantes.", false, payment.id ?? null,
          { stage: "pix_qr_code", category: "unknown" });
      })
    : null;

  return { payment, customer, pixQrCode };
}

export async function createAsaasBoletoPayment(input: AsaasPixPaymentInput) {
  const externalReference = compactPlatformBillingReference(input.externalReference);
  const customer = await createAsaasCustomer({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    name: input.payerName,
    cpfCnpj: input.payerDocument,
    email: input.payerEmail,
    mobilePhone: input.payerPhone,
    postalCode: input.payerZipCode,
    ...parseAsaasAddress(input.payerAddress),
    externalReference,
    notificationDisabled: true,
  });
  const dueDate = input.dueDate ?? formatAsaasDueDate(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));
  const payment = await requestAsaas<AsaasPaymentResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: "/payments",
    method: "POST",
    idempotencyKey: input.idempotencyKey,
    payload: {
      customer: customer.id,
      billingType: "BOLETO",
      value: normalizeAsaasAmount(input.amount),
      dueDate,
      description: sanitizeAsaasText(input.description, 500) ?? "Pedido ConnectyHub",
      externalReference,
    },
    fallbackMessage: "Nao foi possivel gerar boleto no Asaas.",
  });
  return { payment, customer };
}

export async function createAsaasCheckout(input: AsaasCheckoutInput) {
  const billingTypes = input.billingTypes?.length ? input.billingTypes : ["CREDIT_CARD"];
  const amount = normalizeAsaasAmount(input.amount);
  const fallbackItemName = sanitizeAsaasText(input.description, 30) ?? "Pedido ConnectyHub";
  const items = buildAsaasCheckoutItems(input.items, amount, fallbackItemName);
  const maxInstallmentCount = normalizeAsaasInstallmentCount(input.maxInstallmentCount);
  const chargeTypes = normalizeAsaasCheckoutChargeTypes(input.chargeTypes, maxInstallmentCount);
  const checkout = await requestAsaas<AsaasCheckoutResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: "/checkouts",
    method: "POST",
    idempotencyKey: input.idempotencyKey,
    payload: {
      billingTypes,
      chargeTypes,
      minutesToExpire: normalizeAsaasCheckoutExpiration(input.minutesToExpire),
      externalReference: input.externalReference,
      items,
      ...(chargeTypes.includes("INSTALLMENT") ? { installment: { maxInstallmentCount } } : {}),
      ...(chargeTypes.includes("RECURRENT") ? { subscription: buildAsaasCheckoutSubscription(input.subscription) } : {}),
      customerData: await buildAsaasCheckoutCustomerData(input),
      callback: buildAsaasCheckoutCallback(input),
    },
    fallbackMessage: "Nao foi possivel criar o checkout Asaas.",
  });

  return checkout;
}

export async function getAsaasPayment(input: {
  accessToken: string;
  mode?: AsaasMode | null;
  apiBaseUrl?: string | null;
  paymentId: string;
}) {
  return requestAsaas<AsaasPaymentResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: `/payments/${encodeURIComponent(input.paymentId)}`,
    method: "GET",
    fallbackMessage: "Nao foi possivel consultar a cobranca Asaas.",
  });
}

/** Checkout webhooks omit a payment ID; use the provider's documented filter. */
export async function getAsaasCheckoutPayments(input: {
  accessToken: string; mode?: AsaasMode | null; apiBaseUrl?: string | null; checkoutId: string;
}) {
  const result = await requestAsaas<{ data?: AsaasPaymentResponse[]; hasMore?: boolean }>({
    ...input, endpoint: `/payments?checkoutSession=${encodeURIComponent(input.checkoutId)}&limit=100`, method: "GET",
    fallbackMessage: "Não foi possível conferir as cobranças do checkout Asaas.",
  });
  if (!Array.isArray(result.data)) throw new Error("A consulta do checkout retornou um resultado incompleto.");
  return { payments: result.data, hasMore: result.hasMore === true };
}

export async function getAsaasPixQrCode(input: {
  accessToken: string;
  mode?: AsaasMode | null;
  apiBaseUrl?: string | null;
  paymentId: string;
}) {
  return requestAsaas<AsaasPixQrCodeResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: `/payments/${encodeURIComponent(input.paymentId)}/pixQrCode`,
    method: "GET",
    fallbackMessage: "Nao foi possivel obter o Pix copia e cola no Asaas.",
  });
}

async function createAsaasPaymentWebhook(input: {
  accessToken: string;
  mode: AsaasMode;
  apiBaseUrl?: string | null;
  url: string;
  authToken: string;
  email?: string | null;
  name?: string | null;
  events?: string[] | null;
}) {
  return requestAsaas<AsaasWebhookResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: "/webhooks",
    method: "POST",
    payload: buildAsaasPaymentWebhookPayload(input),
    fallbackMessage: "Nao foi possivel criar webhook Asaas automaticamente.",
  });
}

async function ensureAsaasPaymentWebhook(input: {
  accessToken: string;
  mode: AsaasMode;
  apiBaseUrl?: string | null;
  url: string;
  authToken: string;
  email?: string | null;
  name?: string | null;
  events?: string[] | null;
}): Promise<AsaasWebhookResponse & { reused?: boolean }> {
  try {
    const webhook = await createAsaasPaymentWebhook(input);
    return { ...webhook, reused: false };
  } catch (error) {
    // The owner's login e-mail is only a contact for webhook failures: Asaas refusing it must not leave payments unconfirmed.
    if (input.email && isAsaasInvalidEmailError(error)) {
      return ensureAsaasPaymentWebhook({ ...input, email: null });
    }
    if (!isAsaasDuplicateWebhookError(error)) {
      throw error;
    }

    const existing = await findAsaasPaymentWebhook(input);
    if (!existing?.id) {
      throw error;
    }

    const updated = await updateAsaasPaymentWebhook({
      ...input,
      webhookId: existing.id,
    });

    return {
      ...existing,
      ...updated,
      id: updated.id ?? existing.id,
      reused: true,
    };
  }
}

async function createAsaasPaymentWebhookWithEmailFallback(input: Parameters<typeof createAsaasPaymentWebhook>[0]) {
  try { return await createAsaasPaymentWebhook(input); }
  catch (error) {
    if (!input.email || !isAsaasInvalidEmailError(error)) throw error;
    return createAsaasPaymentWebhook({ ...input, email: null });
  }
}

async function updateAsaasPaymentWebhook(input: {
  accessToken: string;
  mode: AsaasMode;
  apiBaseUrl?: string | null;
  webhookId: string;
  url: string;
  authToken: string;
  email?: string | null;
  name?: string | null;
  events?: string[] | null;
}) {
  return requestAsaas<AsaasWebhookResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: `/webhooks/${encodeURIComponent(input.webhookId)}`,
    method: "PUT",
    payload: buildAsaasPaymentWebhookPayload(input),
    fallbackMessage: "Nao foi possivel atualizar o webhook Asaas existente.",
  });
}

async function findAsaasPaymentWebhook(input: {
  accessToken: string;
  mode: AsaasMode;
  apiBaseUrl?: string | null;
  url: string;
  name?: string | null;
}) {
  const expectedUrl = normalizeAsaasWebhookUrl(input.url);
  let offset = 0;

  for (let page = 0; page < 5; page += 1) {
    const webhooks = await requestAsaas<AsaasWebhookListResponse>({
      accessToken: input.accessToken,
      mode: input.mode,
      apiBaseUrl: input.apiBaseUrl,
      endpoint: `/webhooks?limit=100&offset=${offset}`,
      method: "GET",
      fallbackMessage: "Nao foi possivel listar webhooks Asaas.",
    });
    const entries = webhooks.data ?? [];
    const matchingByUrl = entries.find((webhook) => normalizeAsaasWebhookUrl(webhook.url) === expectedUrl);
    if (matchingByUrl) return matchingByUrl;

    if (!webhooks.hasMore || entries.length === 0) break;
    offset += 100;
  }

  return null;
}

function buildAsaasPaymentWebhookPayload(input: {
  url: string;
  authToken: string;
  email?: string | null;
  name?: string | null;
  events?: string[] | null;
}): JsonRecord {
  return {
    name: input.name?.trim() || "ConnectyHub - Pagamentos",
    url: input.url,
    email: normalizeAsaasWebhookEmail(input.email),
    enabled: true,
    interrupted: false,
    apiVersion: 3,
    authToken: input.authToken,
    sendType: "SEQUENTIALLY",
    events: input.events?.length ? input.events : asaasPaymentWebhookEvents,
  };
}

function isAsaasDuplicateWebhookError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const normalized = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  return (normalized.includes("ja existe") && normalized.includes("mesmos atributos"))
    || (normalized.includes("already") && normalized.includes("webhook"));
}

function normalizeAsaasWebhookUrl(url?: string | null) {
  return url?.trim().replace(/\/+$/, "").toLowerCase() ?? "";
}

export function extractAsaasPaymentData(payment: AsaasPaymentResponse, qrCode?: AsaasPixQrCodeResponse | null, event?: string | null): AsaasPaymentData {
  const financialStatus = mapAsaasPaymentStatus(payment.status);
  // Asaas can keep status=PENDING on an excluded payment. Preserve verified
  // financial outcomes, and prefer an explicit fresh deleted=false to an old event.
  const deleted = payment.deleted === true || (payment.deleted !== false && event?.trim().toUpperCase() === "PAYMENT_DELETED");
  const providerStatus = deleted && !["approved", "refunded"].includes(financialStatus) ? "DELETED" : payment.status ?? null;

  return {
    status: mapAsaasPaymentStatus(providerStatus),
    providerStatus,
    providerStatusDetail: readAsaasErrorMessage(payment) ?? null,
    providerPaymentId: payment.id ?? null,
    providerCustomerId: payment.customer ?? null,
    paidAt: payment.paymentDate ?? payment.clientPaymentDate ?? null,
    pixQrCode: qrCode?.payload ?? null,
    pixQrCodeBase64: qrCode?.encodedImage ?? null,
    pixTicketUrl: payment.invoiceUrl ?? null,
    pixExpirationDate: qrCode?.expirationDate ?? null,
  };
}

export function mapAsaasPaymentStatus(status: string | null | undefined): SalesCatalogPaymentSessionStatus {
  const normalized = status?.trim().toUpperCase();

  if (normalized === "RECEIVED" || normalized === "CONFIRMED" || normalized === "RECEIVED_IN_CASH") return "approved";
  if (normalized === "OVERDUE" || normalized === "PENDING") return "pending";
  if (normalized === "REFUNDED" || normalized === "PARTIALLY_REFUNDED" || normalized === "REFUND_REQUESTED" || normalized === "CHARGEBACK_REQUESTED" || normalized === "CHARGEBACK_DISPUTE" || normalized === "AWAITING_CHARGEBACK_REVERSAL" || normalized === "DUNNING_RECEIVED" || normalized === "DUNNING_REQUESTED") return "refunded";
  if (normalized === "DELETED" || normalized === "CANCELLED" || normalized === "CANCELED") return "cancelled";
  if (normalized === "PAYMENT_REFUSED" || normalized === "FAILED") return "rejected";
  return "created";
}

export function buildAsaasCheckoutUrl(checkout: AsaasCheckoutResponse) {
  const explicit = checkout.url ?? checkout.checkoutUrl ?? checkout.link;
  if (explicit) return explicit;
  if (!checkout.id) return null;

  return `https://asaas.com/checkoutSession/show?id=${encodeURIComponent(checkout.id)}`;
}

export function verifyAsaasWebhookToken(input: {
  header: string | null;
  token: string | null;
}) {
  if (!input.token) {
    return { ok: false, skipped: true, reason: "missing_webhook_token" };
  }

  if (!input.header) {
    return { ok: false, skipped: false, reason: "missing_asaas_access_token_header" };
  }

  const header = input.header.trim();

  return {
    ok: timingSafeStringEqual(header, input.token),
    skipped: false,
    reason: header ? "signature_mismatch" : "missing_asaas_access_token_header",
  };
}

async function createAsaasCustomer(input: AsaasCustomerInput) {
  const cpfCnpj = normalizeAsaasDocument(input.cpfCnpj);
  const name = sanitizeAsaasText(input.name, 120);

  if (!name) {
    throw new AsaasRequestError("Informe o nome do cliente para criar cobranca no Asaas.", 400, { category: "validation", field: "customer_name" });
  }

  if (!cpfCnpj) {
    throw new AsaasRequestError("Informe CPF ou CNPJ do cliente para criar cobranca no Asaas.", 400, { category: "validation", field: "customer_document" });
  }

  const customer = await requestAsaas<AsaasCustomerResponse>({
    accessToken: input.accessToken,
    mode: input.mode,
    apiBaseUrl: input.apiBaseUrl,
    endpoint: "/customers",
    method: "POST",
    payload: {
      name,
      cpfCnpj,
      email: sanitizeAsaasText(input.email, 120) ?? undefined,
      phone: normalizeAsaasPhone(input.phone),
      mobilePhone: normalizeAsaasPhone(input.mobilePhone ?? input.phone),
      postalCode: normalizeAsaasPostalCode(input.postalCode) ?? undefined,
      address: sanitizeAsaasText(input.address, 120) ?? undefined,
      addressNumber: sanitizeAsaasText(input.addressNumber, 20) ?? undefined,
      complement: sanitizeAsaasText(input.complement, 255) ?? undefined,
      province: sanitizeAsaasText(input.province, 80) ?? undefined,
      // Customer references have a 100-character limit. Keep payment references
      // untouched: webhooks and reconciliation use the complete billing identity.
      externalReference: input.externalReference && input.externalReference.length > 100
        ? `connectyhub:${createHash("sha256").update(input.externalReference).digest("hex")}`
        : input.externalReference,
      notificationDisabled: input.notificationDisabled ?? true,
    },
    fallbackMessage: "Nao foi possivel cadastrar o cliente no Asaas.",
  });

  if (!customer.id) {
    throw new Error("Asaas nao retornou o cliente da cobranca.");
  }

  return customer;
}

export async function validateAsaasAccessToken(input: { accessToken: string; mode: AsaasMode }) {
  const [account, pixKeys] = await Promise.all([
    requestAsaas<JsonRecord>({
      accessToken: input.accessToken,
      mode: input.mode,
      endpoint: "/myAccount",
      method: "GET",
      fallbackMessage: "Nao foi possivel validar a API Key do Asaas.",
    }).catch(() => null),
    requestAsaas<{ data?: Array<{ status?: string; key?: string; id?: string; type?: string }> }>({
      accessToken: input.accessToken,
      mode: input.mode,
      endpoint: "/pix/addressKeys?status=ACTIVE&limit=100&offset=0",
      method: "GET",
      fallbackMessage: "Nao foi possivel validar as chaves Pix do Asaas.",
    }).catch(() => null),
  ]);

  if (!account && !pixKeys) {
    throw new Error("API Key Asaas invalida ou sem acesso ao ambiente selecionado.");
  }

  const label = readString(account?.name)
    ?? readString(account?.commercialName)
    ?? readString(account?.companyName)
    ?? readString(account?.email)
    ?? null;
  const id = readString(account?.id)
    ?? readString(account?.accountId)
    ?? readString(account?.walletId)
    ?? null;
  const walletId = readString(account?.walletId) ?? readString(account?.wallet_id) ?? null;
  const activePixKeys = (pixKeys?.data ?? []).filter((key) => key.status === "ACTIVE");

  return {
    id,
    walletId,
    label,
    status: readString(account?.status) ?? "validated",
    hasActivePixKey: activePixKeys.length > 0,
    pixKeyCount: activePixKeys.length,
  };
}

async function requestAsaas<T>(input: {
  accessToken: string;
  mode?: AsaasMode | null;
  apiBaseUrl?: string | null;
  endpoint: string;
  method: "GET" | "POST" | "PUT";
  payload?: JsonRecord;
  idempotencyKey?: string | null;
  fallbackMessage: string;
}): Promise<T> {
  const response = await fetch(`${getAsaasApiBaseUrl(input.mode, input.apiBaseUrl)}${input.endpoint}`, {
    method: input.method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": buildAsaasUserAgent(input.mode),
      access_token: input.accessToken,
      ...(input.idempotencyKey ? { "asaas-idempotency-key": input.idempotencyKey } : {}),
    },
    body: input.method === "POST" || input.method === "PUT" ? JSON.stringify(compactObject(input.payload ?? {})) : undefined,
  });
  const body = await response.json().catch(() => null) as (T & { errors?: AsaasErrorItem[]; error?: string; message?: string }) | null;

  if (!response.ok || !body) {
    throw new AsaasRequestError(readAsaasErrorMessage(body) ?? input.fallbackMessage, response.status, classifyAsaasRequestRecovery(response.status, body));
  }

  if (Array.isArray(body.errors) && body.errors.length > 0) {
    throw new AsaasRequestError(readAsaasErrorMessage(body) ?? input.fallbackMessage, response.status, classifyAsaasRequestRecovery(response.status, body));
  }

  return body as T;
}

function buildAsaasUserAgent(mode?: AsaasMode | null) {
  const normalizedMode = mode === "sandbox" ? "sandbox" : "production";

  return `ConnectyHub/1.0 (Next.js; ${normalizedMode})`;
}

function getAsaasApiBaseUrl(mode?: AsaasMode | null, apiBaseUrl?: string | null) {
  const normalizedMode = mode === "sandbox" ? "sandbox" : "production";
  const configured = apiBaseUrl?.trim() || (normalizedMode === "sandbox"
    ? process.env.ASAAS_SANDBOX_API_BASE_URL?.trim()
    : process.env.ASAAS_API_BASE_URL?.trim());
  const baseUrl = configured || (normalizedMode === "sandbox"
    ? "https://api-sandbox.asaas.com/v3"
    : "https://api.asaas.com/v3");

  return baseUrl.replace(/\/+$/, "");
}

async function loadAsaasPlatformCredential(client: SupabaseClient | undefined, envNames: string[]) {
  const credentials = new Map<string, string>();

  if (client) {
    const { data, error } = await client
      .from("integration_credentials")
      .select("env_name, encrypted_value")
      .eq("scope", "platform")
      .eq("integration_id", asaasPlatformIntegrationId)
      .is("organization_id", null)
      .in("env_name", envNames)
      .order("updated_at", { ascending: false });

    if (!error) {
      for (const credential of (data ?? []) as PlatformCredentialRow[]) {
        if (!credential.env_name || !credential.encrypted_value || credentials.has(credential.env_name)) {
          continue;
        }

        try {
          credentials.set(credential.env_name, decryptCredentialValue(credential.encrypted_value));
        } catch {
          // Environment variables below keep the redirect usable during key rotation.
        }
      }
    }
  }

  for (const envName of envNames) {
    const value = credentials.get(envName)?.trim() || process.env[envName]?.trim();

    if (value) {
      return value;
    }
  }

  return "";
}

function createSafeAsaasAffiliateUrl(value: string) {
  try {
    return new URL(value);
  } catch {
    return new URL("https://www.asaas.com/");
  }
}

async function buildAsaasCheckoutCustomerData(input: AsaasCheckoutInput) {
  const document = normalizeAsaasDocument(input.payerDocument);
  const name = sanitizeAsaasText(input.payerName, 120);
  const address = parseCheckoutAddress(input.payerAddress);
  const postalCode = normalizeAsaasPostalCode(input.payerZipCode);
  const postalAddress = postalCode ? await lookupAsaasCheckoutPostalAddress(postalCode) : null;
  const customerData = compactObject({
    name: name ?? undefined,
    cpfCnpj: document ?? undefined,
    email: sanitizeAsaasText(input.payerEmail, 120) ?? undefined,
    phone: normalizeAsaasPhone(input.payerPhone) ?? undefined,
    mobilePhone: normalizeAsaasPhone(input.payerPhone) ?? undefined,
    postalCode: postalCode ?? undefined,
    ...address,
    addressNumber: address.addressNumber ? Number(address.addressNumber) : undefined,
    province: address.province ?? postalAddress?.bairro,
    city: postalAddress?.ibge ? Number(postalAddress.ibge) : undefined,
  });

  return Object.keys(customerData).length > 0 ? customerData : undefined;
}

async function lookupAsaasCheckoutPostalAddress(postalCode: string): Promise<{ bairro?: string; ibge?: string } | null> {
  try {
    const response = await fetch(`https://viacep.com.br/ws/${postalCode}/json/`, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const data = await response.json();
    return data && !data.erro ? { bairro: readString(data.bairro) ?? undefined, ibge: /^\d{7}$/.test(data.ibge) ? data.ibge : undefined } : null;
  } catch { return null; }
}

function buildAsaasCheckoutCallback(input: AsaasCheckoutInput) {
  const callback = compactObject({
    successUrl: input.successUrl ?? undefined,
    cancelUrl: input.cancelUrl ?? undefined,
    expiredUrl: input.expiredUrl ?? undefined,
  });

  return Object.keys(callback).length > 0 ? callback : undefined;
}

function buildAsaasCheckoutItems(
  items: AsaasCheckoutInput["items"] | undefined,
  fallbackAmount: number,
  fallbackName: string,
) {
  const mapped = (items ?? []).flatMap((item) => {
    const name = sanitizeAsaasText(item.title, 30);
    const quantity = normalizeAsaasQuantity(item.quantity);
    const value = normalizeAsaasItemValue(item, quantity);

    if (!name || !value) return [];

    return [{ name, quantity, value }];
  });
  const mappedTotal = mapped.reduce((total, item) => total + item.quantity * item.value, 0);

  if (mapped.length > 0 && Math.round(mappedTotal * 100) === Math.round(fallbackAmount * 100)) {
    return mapped;
  }

  return [{ name: sanitizeAsaasText(fallbackName, 30) ?? "Pedido", quantity: 1, value: fallbackAmount }];
}

function normalizeAsaasItemValue(
  item: NonNullable<AsaasCheckoutInput["items"]>[number],
  quantity: number,
) {
  const total = normalizeNullableAsaasAmount(item.total);
  if (total && quantity > 0) return roundAsaasAmount(total / quantity);

  return normalizeNullableAsaasAmount(item.salePrice)
    ?? normalizeNullableAsaasAmount(item.unitPrice)
    ?? null;
}

function normalizeAsaasCheckoutExpiration(value: number | null | undefined) {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : 60;

  return Math.min(1440, Math.max(10, Math.round(parsed)));
}

function normalizeAsaasInstallmentCount(value: number | null | undefined) {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : 1;

  return Math.min(21, Math.max(1, Math.round(parsed)));
}

function normalizeAsaasCheckoutChargeTypes(
  value: AsaasCheckoutChargeType[] | null | undefined,
  maxInstallmentCount: number,
): AsaasCheckoutChargeType[] {
  const allowed = new Set<AsaasCheckoutChargeType>(["DETACHED", "INSTALLMENT", "RECURRENT"]);
  const explicit = (value ?? []).filter((item): item is AsaasCheckoutChargeType => allowed.has(item));

  if (explicit.length > 0) {
    return Array.from(new Set(explicit));
  }

  return maxInstallmentCount > 1 ? ["DETACHED", "INSTALLMENT"] : ["DETACHED"];
}

function buildAsaasCheckoutSubscription(value: AsaasCheckoutInput["subscription"]) {
  return compactObject({
    cycle: value?.cycle ?? "MONTHLY",
    nextDueDate: value?.nextDueDate ?? formatAsaasDateTime(new Date()),
    endDate: value?.endDate ?? undefined,
  });
}

function normalizeAsaasQuantity(value: number | null | undefined) {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : 1;

  return Math.max(1, Math.trunc(parsed));
}

function normalizeAsaasAmount(value: string | number) {
  const parsed = normalizeNullableAsaasAmount(value);

  if (!parsed || parsed <= 0) {
    throw new Error("Informe um valor valido para criar cobranca no Asaas.");
  }

  return parsed;
}

function normalizeNullableAsaasAmount(value: string | number | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return roundAsaasAmount(value);
  }

  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(/[^\d,.-]/g, "")
    .replace(/\.(?=\d{3}(?:\D|$))/g, "")
    .replace(",", ".");
  const parsed = Number(cleaned);

  return Number.isFinite(parsed) ? roundAsaasAmount(parsed) : null;
}

function roundAsaasAmount(value: number) {
  return Math.round(value * 100) / 100;
}

function normalizeAsaasAccessToken(value: string | null | undefined) {
  return value?.trim() || null;
}

/** Asaas only accepts plain addresses (no "&", accents or spaces): anything else falls back to the platform alert address. */
function normalizeAsaasWebhookEmail(value: string | null | undefined) {
  const accepted = (candidate: string | null | undefined) => {
    const email = candidate?.trim().toLowerCase();
    return email && /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email) ? email : null;
  };

  return accepted(value)
    ?? accepted(process.env.ASAAS_WEBHOOK_ALERT_EMAIL)
    ?? accepted(process.env.NEXT_PUBLIC_SUPPORT_EMAIL)
    ?? "connectyhub@gmail.com";
}

function isAsaasInvalidEmailError(error: unknown) {
  const message = (error instanceof Error ? error.message : String(error ?? "")).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return message.includes("email") && message.includes("invalid");
}

function normalizeAsaasDocument(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "") ?? "";

  return digits.length === 11 || digits.length === 14 ? digits : null;
}

function normalizeAsaasPostalCode(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "") ?? "";

  return digits.length === 8 ? digits : null;
}

function normalizeAsaasPhone(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "") ?? "";
  const local = digits.startsWith("55") && (digits.length === 12 || digits.length === 13) ? digits.slice(2) : digits;
  return local.length === 10 || local.length === 11 ? local : undefined;
}

function parseAsaasAddress(value: string | null | undefined) {
  return compactObject(parseCheckoutAddress(sanitizeAsaasText(value, 255)));
}

function sanitizeAsaasText(value: string | null | undefined, maxLength: number) {
  const text = value?.replace(/\s+/g, " ").trim();

  return text ? text.slice(0, maxLength) : null;
}

function compactObject(record: JsonRecord) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  );
}

function formatAsaasDueDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatAsaasDateTime(date: Date) {
  return date.toISOString().replace("T", " ").slice(0, 19);
}

function readAsaasErrorMessage(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const record = value as { errors?: AsaasErrorItem[]; error?: string; message?: string };
  const errors = Array.isArray(record.errors) ? record.errors : [];
  const errorMessages = errors
    .map((error) => error.description ?? error.message ?? error.code)
    .filter((item): item is string => Boolean(item));

  return errorMessages[0] ?? record.message ?? record.error ?? null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function createAsaasWebhookSecret() {
  return randomBytes(32).toString("hex");
}

function timingSafeStringEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function getAppBaseUrl() {
  const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : null;
  const deploymentUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL
    || process.env.APP_URL
    || productionUrl
    || deploymentUrl
    || "http://localhost:3000";

  return baseUrl.replace(/\/+$/, "");
}
