import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";

export interface IntelligenceWalletSummary {
  organizationId: string;
  balanceCredits: number;
  reservedCredits: number;
  availableCredits: number;
  lifetimePurchasedCredits: number;
  lifetimeUsedCredits: number;
  hasAccess: boolean;
  planTier: string;
  discountPercent: number;
  allowedServiceCodes: string[];
  serviceDiscounts: Record<string,number>;
}

export async function getIntelligenceWalletSummary(
  organizationId: string,
  client: SupabaseClient = createServiceClient(),
): Promise<IntelligenceWalletSummary> {
  const [{ data: wallet, error: walletError }, { data: entitlement, error: accessError }, subscriptions, allowed] = await Promise.all([
    client
      .from("intelligence_wallets")
      .select("balance_credits, reserved_credits, lifetime_purchased_credits, lifetime_used_credits")
      .eq("organization_id", organizationId)
      .maybeSingle(),
    client
      .from("intelligence_entitlements")
      .select("status, plan_tier, discount_percent")
      .eq("organization_id", organizationId)
      .maybeSingle(),
    client.from("organization_subscriptions").select("status,current_period_end,metadata").eq("organization_id", organizationId).like("plan_code", "intelligence_%"),
    client.rpc('intelligence_allowed_services',{p_org:organizationId}),
  ]);
  if (walletError || accessError || subscriptions.error || allowed.error) throw new Error("INTELLIGENCE_UNAVAILABLE");
  const discount = (subscriptions.data ?? []).reduce((best, sub) => {
    if (!["active", "canceled", "cancelled"].includes(sub.status) || !sub.current_period_end || Date.parse(sub.current_period_end) <= Date.now()) return best;
    return Math.max(best, Number(sub.metadata?.commercial_terms?.intelligence_discount_percent ?? 0));
  }, 0);

  const balance = Number(wallet?.balance_credits ?? 0);
  const serviceDiscounts:Record<string,number>={};
  for(const sub of subscriptions.data??[]){
    if(!['active','canceled','cancelled'].includes(sub.status)||!sub.current_period_end||Date.parse(sub.current_period_end)<=Date.now())continue;
    const terms=sub.metadata?.commercial_terms;
    for(const code of terms?.intelligence_service_codes??allowed.data??[]) serviceDiscounts[code]=Math.max(serviceDiscounts[code]??0,Number(terms?.intelligence_discount_percent??0));
  }
  const reserved = Number(wallet?.reserved_credits ?? 0);
  return {
    organizationId,
    balanceCredits: balance,
    reservedCredits: reserved,
    availableCredits: Math.max(0, Number((balance - reserved).toFixed(6))),
    lifetimePurchasedCredits: Number(wallet?.lifetime_purchased_credits ?? 0),
    lifetimeUsedCredits: Number(wallet?.lifetime_used_credits ?? 0),
    hasAccess: entitlement?.status === "active",
    planTier: entitlement?.plan_tier ?? "avulso",
    discountPercent: discount,
    allowedServiceCodes: allowed.data??[],
    serviceDiscounts,
  };
}

export async function listIntelligenceLedger(
  organizationId: string,
  limit = 50,
  client: SupabaseClient = createServiceClient(),
) {
  const { data, error } = await client
    .from("intelligence_ledger")
    .select("id, entry_type, amount_credits, balance_after_credits, service_code, channel, price_version, quantity, request_id, external_reference, metadata, created_at")
    .eq("wallet_organization_id", organizationId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Erro ao consultar extrato de consultas: ${error.message}`);
  }
  return data ?? [];
}

export async function reserveIntelligenceCredits(
  params: {
    walletOrganizationId: string;
    executorOrganizationId: string;
    requestId: string;
    serviceCode: string;
    channel: string;
    priceVersion: string;
    amountCredits: number;
    idempotencyKey?: string;
    metadata?: Record<string, unknown>;
  },
  client: SupabaseClient = createServiceClient(),
) {
  const { data, error } = await client.rpc("reserve_intelligence_credits", {
    p_wallet_org: params.walletOrganizationId,
    p_executor_org: params.executorOrganizationId,
    p_request_id: params.requestId,
    p_service_code: params.serviceCode,
    p_channel: params.channel,
    p_price_version: params.priceVersion,
    p_amount: params.amountCredits,
    p_idempotency_key: params.idempotencyKey ?? null,
    p_metadata: params.metadata ?? {},
  });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function settleIntelligenceReservation(
  requestId: string,
  finalAmountCredits?: number,
  metadata: Record<string, unknown> = {},
  client: SupabaseClient = createServiceClient(),
) {
  const { data, error } = await client.rpc("settle_intelligence_reservation", {
    p_request_id: requestId,
    p_final_amount: finalAmountCredits ?? null,
    p_metadata: metadata,
  });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function releaseIntelligenceReservation(
  requestId: string,
  status: "released" | "uncertain" = "released",
  metadata: Record<string, unknown> = {},
  client: SupabaseClient = createServiceClient(),
) {
  const { data, error } = await client.rpc("release_intelligence_reservation", {
    p_request_id: requestId,
    p_status: status,
    p_metadata: metadata,
  });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}
