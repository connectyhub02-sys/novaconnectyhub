import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The customer switched to Pix after a card link went out: an open Pix for the same order
 * replaces that card link, so one order is never charged twice. Returns the message to show,
 * or null when the card link is still the current way to pay.
 */
export async function cardSessionReplacedByPix(
  client: SupabaseClient,
  session: { id: string; organization_id: string; order_id: string },
  order: { latest_payment_session_id?: unknown },
): Promise<string | null> {
  const latestId = typeof order.latest_payment_session_id === "string" ? order.latest_payment_session_id : null;
  if (!latestId || latestId === session.id) return null;
  const { data: latest } = await client.from("sales_catalog_payment_sessions").select("method, status")
    .eq("id", latestId).eq("organization_id", session.organization_id).eq("order_id", session.order_id).maybeSingle();
  return latest?.method === "pix" && ["created", "pending"].includes(String(latest.status))
    ? "Este pedido passou a ser pago por Pix. Use o código Pix que você recebeu no WhatsApp."
    : null;
}
