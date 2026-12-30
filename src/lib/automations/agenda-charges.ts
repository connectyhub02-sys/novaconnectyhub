import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AsaasDirectError, findAsaasBillingPix, getAsaasNativePayment, refundAsaasPayment, retireAsaasPayment } from "@/lib/sales-catalog/asaas-direct";
import { AsaasPixCreationError, createAsaasPixPayment, getAsaasPixQrCode, loadAsaasIntegrationSecrets, verifyAsaasWebhookToken, type AsaasPaymentResponse } from "@/lib/sales-catalog/asaas";
import { chargeRules, chargeTotal, type AgendaCharge, type ChargeRules } from "./agenda-charge-view";
import { localContactTime } from "./contact-window";

const prefix = "agenda:";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const paidStatuses = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];
const MINUTE = 60000;
type StoredCharge = AgendaCharge & { provider_payment_id: string | null; pix_code: string | null; verify_tries: number };
type Connection = NonNullable<Awaited<ReturnType<typeof loadAsaasIntegrationSecrets>>>;
const reference = (id: string) => `${prefix}${id}`;
const cents = (value: unknown) => Math.round(Number(value) * 100);

async function byId(client: SupabaseClient, id: string) {
  const row = await client.from("customer_agenda_charges").select("*").eq("id", id).maybeSingle();
  if (row.error) throw new Error("Não foi possível consultar o pagamento da reserva.");
  return row.data as StoredCharge | null;
}

/** What this customer has to pay for this service, or null when the booking is free for them. */
export async function chargeFor(client: SupabaseClient, org: string, pool: readonly ChargeRules[], leadId: string, party: number) {
  const rule = chargeRules(pool);
  if (!rule) return null;
  const settings = await client.from("customer_agenda_settings").select("charges_allowed,charge_hold_minutes").eq("organization_id", org).maybeSingle();
  if (settings.error) throw new Error("Não foi possível consultar a cobrança da agenda.");
  if (!settings.data?.charges_allowed) return null;
  if (rule.audience !== "all") {
    const past = await client.from("customer_agenda_bookings").select("status").eq("organization_id", org).eq("lead_id", leadId).in("status", ["completed", "no_show"]).limit(200);
    if (past.error) throw new Error("Não foi possível consultar o histórico do cliente.");
    const missed = past.data.some(b => b.status === "no_show"), came = past.data.some(b => b.status === "completed");
    if (!missed && (rule.audience === "missed" || came)) return null;
  }
  return { ...rule, total: chargeTotal(rule, party), holdMinutes: Number(settings.data.charge_hold_minutes ?? 30) };
}

export async function leadCharges(client: SupabaseClient, org: string, leadId: string) {
  const rows = await client.from("customer_agenda_charges").select("*").eq("organization_id", org).eq("lead_id", leadId).in("money", ["none", "held", "credit", "refund_due", "refunding"]).order("created_at", { ascending: false }).limit(20);
  if (rows.error) throw new Error("Não foi possível consultar os pagamentos da reserva.");
  return ((rows.data ?? []) as StoredCharge[]).filter(row => row.status === "waiting" || row.status === "paid");
}
export async function bookingCharge(client: SupabaseClient, org: string, bookingId: string) {
  const row = await client.from("customer_agenda_charges").select("*").eq("organization_id", org).eq("booking_id", bookingId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (row.error) throw new Error("Não foi possível consultar o pagamento da reserva.");
  return row.data as StoredCharge | null;
}
/** What the panel lists: money to give back first in the view, then what is still open. */
export async function listCharges(client: SupabaseClient, org: string) {
  const rows = await client.from("customer_agenda_charges").select("id,organization_id,lead_id,conversation_id,agent_id,resource_id,joined_resources,party_size,catalog_item_id,starts_at,ends_at,mode,amount,refund_hours,status,expires_at,paid_at,booking_id,money,refund_reason,refunded_at,problem,created_at,lead:leads(display_name,phone_number)")
    .eq("organization_id", org).order("created_at", { ascending: false }).limit(200);
  if (rows.error) throw new Error("Não foi possível consultar os pagamentos da agenda.");
  return ((rows.data ?? []) as unknown as Array<AgendaCharge & { lead?: unknown }>).map(row => ({ ...row, lead: (Array.isArray(row.lead) ? row.lead[0] : row.lead) ?? null })) as AgendaCharge[];
}
/** Only the connection's existence, never its key. */
export async function chargesReady(client: SupabaseClient, org: string) {
  const row = await client.from("sales_catalog_payment_integrations").select("status").eq("organization_id", org).eq("provider", "asaas").maybeSingle();
  return !row.error && row.data?.status === "connected";
}

type Wanted = {
  org: string; leadId: string; resourceId: string; joined: string[]; start: Date; party: number; item: string | null; conversationId: string | null; agentId: string | null; key: string; timezone: string;
  terms: NonNullable<Awaited<ReturnType<typeof chargeFor>>>; payer: { name: string; document: string; phone: string | null; email: string | null }; description: string;
};
export type ChargeStart = { charge: StoredCharge; error: null } | { charge: null; error: string };

/** Keeps the time and creates the Pix in the company's own account. Nothing is booked yet. */
export async function startCharge(client: SupabaseClient, input: Wanted): Promise<ChargeStart> {
  const connection = await loadAsaasIntegrationSecrets(client, input.org);
  if (!connection) return { charge: null, error: "PAYMENT_UNAVAILABLE" };
  const held = await client.rpc("hold_agenda_charge", {
    p_org: input.org, p_resource: input.resourceId, p_joined: input.joined, p_lead: input.leadId, p_start: input.start.toISOString(), p_party: input.party, p_item: input.item,
    p_conversation: input.conversationId, p_agent: input.agentId, p_key: input.key, p_mode: input.terms.mode, p_amount: input.terms.total, p_refund_hours: input.terms.refundHours,
  });
  if (held.error) return { charge: null, error: held.error.message };
  const charge = held.data as StoredCharge;
  if (charge.status !== "waiting") return { charge: null, error: "CHARGE_CLOSED" };
  if (charge.pix_code) return { charge, error: null };
  let paymentId = charge.provider_payment_id, code: string | null = null;
  try {
    const created = await createAsaasPixPayment({
      accessToken: connection.accessToken, mode: connection.mode, amount: input.terms.total, description: input.description, externalReference: reference(charge.id),
      payerName: input.payer.name, payerDocument: input.payer.document, payerPhone: input.payer.phone, payerEmail: input.payer.email,
      // The provider only knows days: the deadline in minutes is ours.
      dueDate: localContactTime(new Date(charge.expires_at), input.timezone).day, idempotencyKey: charge.id,
    });
    paymentId = created.payment.id ?? null; code = created.pixQrCode?.payload?.trim() || null;
  } catch (error) {
    const known = error instanceof AsaasPixCreationError ? error : null;
    if (known?.safeToRetry) {
      await client.rpc("close_agenda_charge", { p_charge: charge.id, p_status: "cancelled", p_verify: false });
      return { charge: null, error: known.paymentRecovery.field === "customer_document" ? "INVALID_DOCUMENT" : known.paymentRecovery.field ? `INVALID_${known.paymentRecovery.field.toUpperCase()}` : "PAYMENT_UNAVAILABLE" };
    }
    paymentId = known?.providerPaymentId ?? null;
  }
  if (!code) {
    // The charge may exist without its code reaching us: look once more before giving up.
    try {
      paymentId ??= (await findAsaasBillingPix(connection, reference(charge.id), input.terms.total))?.id ?? null;
      if (paymentId) code = (await getAsaasPixQrCode({ accessToken: connection.accessToken, mode: connection.mode, paymentId })).payload?.trim() || null;
    } catch { /* closed below and verified later */ }
  }
  if (!paymentId || !code) {
    if (paymentId) await client.from("customer_agenda_charges").update({ provider_payment_id: paymentId }).eq("id", charge.id);
    await client.rpc("close_agenda_charge", { p_charge: charge.id, p_status: "cancelled", p_verify: true });
    return { charge: null, error: "PAYMENT_UNAVAILABLE" };
  }
  const saved = await client.from("customer_agenda_charges").update({ provider_payment_id: paymentId, provider_mode: connection.mode, pix_code: code, tell: "pix", tell_after: new Date(Date.now() + 90000).toISOString(), verify_due: new Date(Date.now() + 4 * MINUTE).toISOString(), updated_at: new Date().toISOString() })
    .eq("id", charge.id).eq("status", "waiting").select("*").maybeSingle();
  if (saved.error || !saved.data) {
    await client.rpc("close_agenda_charge", { p_charge: charge.id, p_status: "cancelled", p_verify: true });
    return { charge: null, error: "PAYMENT_UNAVAILABLE" };
  }
  return { charge: saved.data as StoredCharge, error: null };
}

async function providerPayment(connection: Connection, charge: StoredCharge): Promise<AsaasPaymentResponse | null> {
  const payment = charge.provider_payment_id ? await getAsaasNativePayment(connection, charge.provider_payment_id)
    : await findAsaasBillingPix(connection, reference(charge.id), Number(charge.amount));
  if (payment && (payment.externalReference !== reference(charge.id) || cents(payment.value) !== cents(charge.amount))) throw new Error("payment_mismatch");
  return payment;
}
async function settle(client: SupabaseClient, charge: StoredCharge, payment: AsaasPaymentResponse) {
  const done = await client.rpc("settle_agenda_charge", { p_charge: charge.id, p_payment: payment.id ?? null, p_paid_at: new Date().toISOString() });
  if (done.error) throw new Error("payment_not_settled");
  return done.data as StoredCharge & { settled: boolean };
}
const refunded = (client: SupabaseClient, id: string) => client.from("customer_agenda_charges")
  .update({ money: "refunded", refunded_at: new Date().toISOString(), problem: null, tell: "refunded", tell_after: new Date().toISOString(), verify_due: null, updated_at: new Date().toISOString() })
  .eq("id", id).eq("status", "paid").neq("money", "refunded").select("id");

/** Brings the charge to what the provider says. Every path ends here: the notice, the deadline and the routine check. */
export async function reconcileCharge(client: SupabaseClient, charge: StoredCharge, connection: Connection, now = Date.now()): Promise<"booked" | "credit" | "refunded" | "expired" | "open" | "closed"> {
  const payment = await providerPayment(connection, charge), status = payment?.status ?? "";
  if (payment && paidStatuses.includes(status) && !payment.deleted && charge.status !== "paid") return (await settle(client, charge, payment)).money === "credit" ? "credit" : "booked";
  if (charge.status === "paid") {
    if (status === "REFUNDED") { await refunded(client, charge.id); return "refunded"; }
    if (charge.money === "refunding") {
      const waited = charge.verify_tries + 1;
      // The provider still shows the money in the account long after the order: it was not given back.
      await client.from("customer_agenda_charges").update(paidStatuses.includes(status) && waited >= 12
        ? { money: "refund_due", problem: "refund_not_done", verify_due: null, updated_at: new Date(now).toISOString() }
        : { verify_tries: waited, verify_due: new Date(now + 10 * MINUTE).toISOString() }).eq("id", charge.id).eq("money", "refunding");
    }
    return "open";
  }
  const over = charge.status !== "waiting" || Date.parse(charge.expires_at) <= now || payment?.deleted === true;
  if (!over) {
    await client.from("customer_agenda_charges").update({ verify_due: new Date(Math.min(now + 4 * MINUTE, Date.parse(charge.expires_at))).toISOString() }).eq("id", charge.id).eq("status", "waiting");
    return "open";
  }
  // The code stops working before the time is offered to somebody else.
  if (payment?.id && !payment.deleted && ["PENDING", "OVERDUE"].includes(status)) await retireAsaasPayment(connection, payment.id, false);
  if (charge.status === "waiting") {
    // Never found at the provider: keep looking for a while, it may only be late.
    await client.rpc("close_agenda_charge", { p_charge: charge.id, p_status: Date.parse(charge.expires_at) <= now ? "expired" : "cancelled", p_verify: !payment, p_tell: Date.parse(charge.expires_at) <= now });
    return "expired";
  }
  await client.from("customer_agenda_charges").update(payment || charge.verify_tries >= 6 ? { verify_due: null } : { verify_tries: charge.verify_tries + 1, verify_due: new Date(now + 10 * MINUTE).toISOString() }).eq("id", charge.id).neq("status", "paid");
  return "closed";
}

/** The customer changed their mind before paying: the code dies first, then the time is free. False when it had already been paid. */
export async function dropCharge(client: SupabaseClient, charge: AgendaCharge) {
  const connection = await loadAsaasIntegrationSecrets(client, charge.organization_id), current = await byId(client, charge.id);
  if (!current || current.status !== "waiting") return current?.status !== "paid";
  if (connection) {
    const payment = await providerPayment(connection, current);
    if (payment && paidStatuses.includes(payment.status ?? "")) { await settle(client, current, payment); return false; }
    if (payment?.id && !payment.deleted) await retireAsaasPayment(connection, payment.id, false);
  }
  await client.rpc("close_agenda_charge", { p_charge: charge.id, p_status: "cancelled", p_verify: true });
  return true;
}

/** Notice from the payment company. Null when it is about something else. */
export async function processChargeWebhook(client: SupabaseClient, payload: Record<string, unknown>, header: string | null): Promise<{ status: number; body: Record<string, unknown> } | null> {
  const payment = payload.payment && typeof payload.payment === "object" ? payload.payment as Record<string, unknown> : {};
  const external = typeof payment.externalReference === "string" ? payment.externalReference : "";
  if (!external.startsWith(prefix)) return null;
  const id = external.slice(prefix.length);
  const charge = uuid.test(id) ? await byId(client, id) : null;
  if (!charge) return { status: 200, body: { ok: true, ignored: true } };
  const connection = await loadAsaasIntegrationSecrets(client, charge.organization_id);
  if (!verifyAsaasWebhookToken({ header, token: connection?.webhookSecret ?? null }).ok) return { status: 401, body: { error: "invalid_webhook_token" } };
  // The notice only says when to look. What happened is read from the provider.
  if (typeof payment.id === "string" && !charge.provider_payment_id) charge.provider_payment_id = payment.id;
  try {
    const result = await reconcileCharge(client, charge, connection!);
    return { status: 200, body: { ok: true, result } };
  } catch { return { status: 503, body: { error: "payment_reconciliation_pending" } }; }
}

/** Every two minutes: closes what was not paid and catches a payment whose notice never arrived. */
export async function sweepCharges(client: SupabaseClient, now = Date.now()) {
  const summary = { checked: 0, booked: 0, expired: 0, errors: 0 };
  const due = await client.from("customer_agenda_charges").select("*").lte("verify_due", new Date(now).toISOString()).order("verify_due").limit(60);
  if (due.error) throw new Error(due.error.message);
  const connections = new Map<string, Connection | null>();
  for (const charge of (due.data ?? []) as StoredCharge[]) {
    try {
      if (!connections.has(charge.organization_id)) connections.set(charge.organization_id, await loadAsaasIntegrationSecrets(client, charge.organization_id));
      const connection = connections.get(charge.organization_id);
      if (!connection) throw new Error("payment_account_disconnected");
      const result = await reconcileCharge(client, charge, connection, now);
      summary.checked++;
      if (result === "booked" || result === "credit") summary.booked++;
      if (result === "expired") summary.expired++;
    } catch (error) {
      summary.errors++;
      const problem = error instanceof AsaasDirectError ? "provider_unavailable" : error instanceof Error ? error.message.slice(0, 80) : "check_failed";
      console.error("agenda_charge_check_failed", charge.id, problem);
      // The calendar is not kept closed forever by a provider that does not answer; the check goes on.
      if (charge.status === "waiting" && Date.parse(charge.expires_at) + 15 * MINUTE < now) await client.rpc("close_agenda_charge", { p_charge: charge.id, p_status: "expired", p_verify: true, p_tell: true });
      else await client.from("customer_agenda_charges").update({ problem, verify_tries: charge.verify_tries + 1, verify_due: charge.verify_tries >= 40 ? null : new Date(now + Math.min(60, 2 + charge.verify_tries * 2) * MINUTE).toISOString() }).eq("id", charge.id);
    }
  }
  return summary;
}

/** A person of the company gives the whole amount back, through the same account that received it. */
export async function refundCharge(client: SupabaseClient, org: string, chargeId: string, actor: string, outside = false) {
  const charge = await byId(client, chargeId);
  if (!charge || charge.organization_id !== org) throw new Error("Pagamento não encontrado.");
  if (charge.money === "refunded" || charge.money === "refunding") throw new Error("Esse valor já foi devolvido ou está em devolução.");
  if (!["refund_due", "credit", "kept"].includes(charge.money)) throw new Error("Cancele o agendamento antes de devolver o dinheiro.");
  const before = charge.money, reason = charge.refund_reason ?? (before === "credit" ? "late" : "team");
  const connection = outside ? null : await loadAsaasIntegrationSecrets(client, org);
  if (!outside && (!connection || !charge.provider_payment_id)) throw new Error("Conecte a conta Asaas para devolver por aqui, ou devolva pelo seu banco e marque como devolvido.");
  // Claimed before calling the provider: two taps never become two refunds.
  const claim = await client.from("customer_agenda_charges").update({ money: "refunding", refund_reason: reason, refunded_by: actor, problem: null, verify_tries: 0, verify_due: new Date(Date.now() + 2 * MINUTE).toISOString(), updated_at: new Date().toISOString() })
    .eq("id", chargeId).eq("organization_id", org).eq("money", before).select("id").maybeSingle();
  if (claim.error || !claim.data) throw new Error("Esse pagamento mudou agora há pouco. Atualize a lista.");
  if (outside) { await refunded(client, chargeId); return "refunded" as const; }
  try {
    const payment = await refundAsaasPayment(connection!, charge.provider_payment_id!, reference(charge.id));
    if (payment.status === "REFUNDED") { await refunded(client, chargeId); return "refunded" as const; }
    return "refunding" as const;
  } catch (error) {
    // Without a clear answer the order may have worked: it stays in progress and is checked, never repeated.
    if (!(error instanceof AsaasDirectError && error.definitive)) return "refunding" as const;
    await client.from("customer_agenda_charges").update({ money: before, problem: "refund_refused", verify_due: null, updated_at: new Date().toISOString() }).eq("id", chargeId).eq("money", "refunding");
    throw new Error("O Asaas não aceitou a devolução. Confira se há saldo na conta e tente de novo, ou devolva pelo seu banco e marque como devolvido.");
  }
}

/** The customer with a late payment prefers the money. The company still confirms the refund. */
export async function askRefund(client: SupabaseClient, charge: AgendaCharge) {
  const saved = await client.from("customer_agenda_charges").update({ money: "refund_due", refund_reason: "late", updated_at: new Date().toISOString() }).eq("id", charge.id).eq("money", "credit").select("id").maybeSingle();
  return !saved.error && !!saved.data;
}
