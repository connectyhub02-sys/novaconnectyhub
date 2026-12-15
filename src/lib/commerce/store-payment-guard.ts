import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** New requests only; existing financial confirmations must always be reconciled. */
export async function assertStoreAgreementPayable(
  client: SupabaseClient,
  organizationId: string,
  orderId: string,
) {
  const period = await client
    .from("commercial_agreement_periods")
    .select("agreement_id,paid_at")
    .eq("order_id", orderId)
    .maybeSingle();
  if (period.error) throw new Error("Não foi possível conferir a assinatura.");
  if (!period.data) return;
  if (period.data.paid_at)
    throw new Error(
      "Este período já está pago. Atualize o checkout para acompanhar seu pedido.",
    );
  const agreement = await client
    .from("commercial_agreements")
    .select("id,state,cancel_at_period_end,reservation_expires_at")
    .eq("id", period.data.agreement_id)
    .eq("organization_id", organizationId)
    .single();
  if (agreement.error)
    throw new Error("Não foi possível conferir a assinatura.");
  const a = agreement.data;
  if (a.cancel_at_period_end || ["cancelled", "ended"].includes(a.state))
    throw new Error(
      "As próximas cobranças desta contratação foram canceladas. Faça um novo pedido para contratar novamente.",
    );
  if (
    a.state === "reserved" &&
    Date.parse(a.reservation_expires_at) <= Date.now()
  )
    throw new Error(
      "A reserva desta oferta expirou. Faça um novo pedido para conferir as condições atuais.",
    );
  const pending = await client.rpc("store_agreement_change_pending", {
    p_agreement: a.id,
  });
  if (pending.error)
    throw new Error("Não foi possível conferir a alteração da assinatura.");
  if (pending.data)
    throw new Error(
      "Você está alterando esta assinatura. Conclua pelo checkout da nova contratação.",
    );
}

/**
 * Platform product rules at payment time: a product under a "block_all" or "block_checkout" rule
 * cannot be charged, even if it was added to the cart before the rule was turned on.
 * Only new charges; payments already made are never touched.
 */
export async function assertOrderProductsAllowed(client: SupabaseClient, organizationId: string, orderId: string) {
  const { data: items, error } = await client
    .from("sales_catalog_order_items")
    .select("catalog_item_id, title")
    .eq("order_id", orderId)
    .eq("organization_id", organizationId);
  if (error || !items?.length) return;
  const ids = [...new Set(items.map((item) => item.catalog_item_id).filter((id): id is string => typeof id === "string"))];
  const { data: products } = ids.length
    ? await client.from("intelligence_memory").select("id, title, content, metadata").in("id", ids).eq("organization_id", organizationId)
    : { data: [] as Array<{ id: string; title: string | null; content: string | null; metadata: Record<string, unknown> | null }> };
  const byId = new Map((products ?? []).map((product) => [product.id, product]));
  const subjects = items.map((item, index) => {
    const product = item.catalog_item_id ? byId.get(item.catalog_item_id) : undefined;
    const metadata = (product?.metadata ?? {}) as Record<string, unknown>;
    return {
      id: item.catalog_item_id ?? `line-${index}`,
      title: product?.title ?? item.title ?? null,
      description: typeof metadata.description === "string" ? metadata.description : product?.content ?? null,
      category: typeof metadata.category === "string" ? metadata.category : null,
    };
  });
  const { judgeProductsForCompliance } = await import("@/lib/compliance/product-compliance");
  const verdicts = await judgeProductsForCompliance(client, subjects);
  const blocked = subjects.find((subject) => verdicts.has(subject.id));
  if (blocked) throw new Error(`O produto "${blocked.title ?? "deste pedido"}" não está disponível para venda na plataforma ConnectyHub.`);
}
