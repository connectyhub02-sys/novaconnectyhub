import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { agendaDatabase } from "./helpers/agenda-database";
import { agendaClient } from "./helpers/agenda-client";

type Payment = { id: string; status: string; value: number; externalReference: string; deleted?: boolean };
const mocks = vi.hoisted(() => ({ send: vi.fn(), create: vi.fn(), refund: vi.fn(), payments: new Map<string, unknown>(), connected: true, down: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({ fetchWhatsappOutbound: mocks.send }));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://wa.test" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "token" }));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: async () => ({ allowed: true }) }));
vi.mock("@/lib/whatsapp/conversation-sender", () => ({ resolveConversationSender: async () => ({ whatsappInstanceId: "00000000-0000-4000-8000-0000000000bb", agentId: null, conversation: null }) }));
vi.mock("@/lib/automations/lead-contact-preferences", () => ({ prepareLeadContact: async () => "https://site.test/contato" }));
vi.mock("@/lib/whatsapp/agent-event-notice", () => ({ generateAgentEventNotice: async () => null }));
vi.mock("@/lib/sales-catalog/asaas", async original => ({ ...await original<object>(),
  loadAsaasIntegrationSecrets: async () => mocks.connected ? { accessToken: "x", mode: "sandbox", webhookSecret: "a".repeat(40) } : null,
  createAsaasPixPayment: mocks.create, getAsaasPixQrCode: async () => ({ payload: "PIXCODE" }) }));
vi.mock("@/lib/sales-catalog/asaas-direct", async original => {
  const real = await original<typeof import("@/lib/sales-catalog/asaas-direct")>(), all = mocks.payments as Map<string, Payment>;
  const check = () => { if (mocks.down) throw new real.AsaasDirectError(false, false); };
  return { ...real, refundAsaasPayment: mocks.refund,
    getAsaasNativePayment: async (_c: unknown, id: string) => { check(); return all.get(id); },
    findAsaasBillingPix: async (_c: unknown, reference: string) => { check(); return [...all.values()].find(p => p.externalReference === reference) ?? null; },
    retireAsaasPayment: async (_c: unknown, id: string) => { check(); const p = all.get(id)!; if (p.status !== "PENDING" && p.status !== "OVERDUE") throw new Error("paid"); p.deleted = true; } };
});
import { AsaasPixCreationError } from "@/lib/sales-catalog/asaas";
import { AsaasDirectError } from "@/lib/sales-catalog/asaas-direct";
import { processChargeWebhook, refundCharge, sweepCharges } from "@/lib/automations/agenda-charges";
import { deliverChargeMessages } from "@/lib/automations/agenda-charge-notices";
import { chargeExplained, chargeTotal, refundRule } from "@/lib/automations/agenda-charge-view";
import { agendaErrorMessage, reserveFromPool, type AgendaResource } from "@/lib/automations/agenda";
import { prepareAgendaTools } from "@/lib/automations/agenda-agent";

const HOUR = 3600000, cpf = "52998224725", secret = "a".repeat(40);
let db: PGlite, client: never;
const day = new Date(Date.now() + 5 * 24 * HOUR - 3 * HOUR).toISOString().slice(0, 10), at = (hour: number) => `${day}T${String(hour).padStart(2, "0")}:00:00-03:00`;
const payments = mocks.payments as Map<string, Payment>;

beforeAll(async () => {
  db = await agendaDatabase();
  await db.exec("alter table leads add column if not exists display_name text, add column if not exists phone_number text, add column if not exists channel text, add column if not exists metadata jsonb default '{}', add column if not exists updated_at timestamptz default now(); alter table organizations add column if not exists name text; alter table whatsapp_instances add column if not exists instance_token_encrypted text; alter table agent_registry add column if not exists persona_name text, add column if not exists name text; create table if not exists conversation_messages(id uuid default gen_random_uuid(),organization_id uuid,conversation_id uuid,lead_id uuid,whatsapp_instance_id uuid,provider text,provider_message_id text,direction text,message_type text,text_content text,occurred_at timestamptz,payload jsonb); create table if not exists sales_catalog_payment_integrations(organization_id uuid,provider text,status text)");
  client = agendaClient(db) as never;
}, 60000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  vi.clearAllMocks(); payments.clear(); mocks.connected = true; mocks.down = false;
  mocks.send.mockImplementation(async () => new Response('{"id":"m"}'));
  mocks.create.mockImplementation(async (input: { amount: number; externalReference: string }) => {
    const payment = { id: `pay_${randomUUID()}`, status: "PENDING", value: input.amount, externalReference: input.externalReference };
    payments.set(payment.id, payment); return { payment, pixQrCode: { payload: "PIXCODE" } };
  });
  mocks.refund.mockImplementation(async (_c: unknown, id: string) => { const p = payments.get(id)!; p.status = "REFUNDED"; return p; });
  await db.exec("update customer_agenda_charges set verify_due=null,tell=null");
});

async function company(rule: { mode?: string; amount?: number; audience?: string; perPerson?: boolean; hours?: number; allowed?: boolean; kind?: string } = {}) {
  const org = randomUUID();
  await db.query("insert into organizations(id) values($1)", [org]);
  await db.query("insert into customer_agenda_settings(organization_id,enabled,timezone,charges_allowed) values($1,true,'America/Sao_Paulo',$2)", [org, rule.allowed ?? true]);
  await db.query("insert into sales_catalog_payment_integrations values($1,'asaas','connected')", [org]);
  await db.query("insert into whatsapp_instances(id,organization_id,status,instance_token_encrypted) values('00000000-0000-4000-8000-0000000000bb',$1,'connected','x') on conflict (id) do update set organization_id=excluded.organization_id", [org]);
  const resource = (await db.query<{ r: AgendaResource }>("with x as (insert into customer_agenda_resources(organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours,charge_mode,charge_amount,charge_audience,charge_per_person,charge_refund_hours) values($1,'Bia','Corte',$2,60,$3,$4,$5,$6,$7,$8,$9) returning *) select to_jsonb(x) r from x",
    [org, rule.kind ?? "service", rule.kind === "table" ? 6 : 1, JSON.stringify([{ days: [1, 2, 3, 4, 5, 6, 7], start: "09:00", end: "18:00" }]), rule.mode ?? "deposit", rule.mode === "free" ? null : rule.amount ?? 50, rule.audience ?? "all", rule.perPerson ?? false, rule.hours ?? 24])).rows[0].r;
  let n = 0;
  const lead = async (name: string) => { const id = randomUUID(); await db.query("insert into leads(id,organization_id,display_name,phone_number,status) values($1,$2,$3,$4,'active')", [id, org, name, `55479${String(20000000 + ++n)}`]);
    await db.query("insert into conversations(id,organization_id,lead_id) values($1,$2,$1)", [id, org]); return id; };
  const tell = (leadId: string, text: string) => db.query("insert into conversation_messages(organization_id,conversation_id,direction,text_content,occurred_at) values($1,$2,'outbound',$3,now())", [org, leadId, text]);
  const tools = (leadId: string, voice = false) => prepareAgendaTools({ client, organizationId: org, conversationId: leadId, leadId, leadName: "Ana Souza", agentId: null as never, runId: randomUUID(), voice, assertCurrent: async () => {} });
  const charge = async (leadId: string) => (await db.query<Record<string, never>>("select * from customer_agenda_charges where lead_id=$1 order by created_at desc", [leadId])).rows[0] as Record<string, never> & { id: string; status: string; money: string; booking_id: string; provider_payment_id: string; refund_reason: string; tell: string; verify_due: Date; problem: string };
  const pay = async (leadId: string, hour = 10) => { await tell(leadId, "O sinal é de R$ 50,00"); return (await tools(leadId)).execute("reservar_com_pix", { servico: "S1", inicio: at(hour), cpf, aceitou_condicoes: true }); };
  const paid = async (leadId: string) => { payments.get((await charge(leadId)).provider_payment_id)!.status = "RECEIVED"; };
  const hook = async (leadId: string, token = secret) => { const c = await charge(leadId); return processChargeWebhook(client, { event: "PAYMENT_RECEIVED", payment: { id: c.provider_payment_id, externalReference: `agenda:${c.id}` } }, token); };
  const booking = async (leadId: string) => (await db.query<{ id: string; status: string; version: number; starts_at: Date }>("select * from customer_agenda_bookings where lead_id=$1 order by created_at desc", [leadId])).rows[0];
  const reserve = (leadId: string, hour: number, customer = false) => reserveFromPool(client, { organizationId: org, resources: [resource], leadId, start: new Date(at(hour)), party: 1, key: randomUUID(), customer });
  return { org, resource, lead, tell, tools, charge, pay, paid, hook, booking, reserve };
}
const soon = () => db.exec("update customer_agenda_charges set verify_due=now()-interval '1 second' where verify_due is not null");

describe("paid bookings", () => {
  it("keeps every company free until it is released, and lets the team book without charging", async () => {
    const c = await company({ allowed: false }), ana = await c.lead("Ana");
    const session = await c.tools(ana);
    expect(session.context).not.toContain("RESERVA PAGA");
    expect(session.declarations.map(t => t.name)).not.toContain("reservar_com_pix");
    expect((await session.execute("agendar_horario", { inicio: at(9) })).ok).toBe(true);
    const on = await company(), bia = await on.lead("Bia");
    expect(await on.reserve(bia, 9, true)).toEqual({ data: null, error: "PAYMENT_REQUIRED" });
    expect((await on.reserve(bia, 9)).data).toBeTruthy();
    expect(agendaErrorMessage("PAYMENT_REQUIRED")).toContain("pagamento");
  });

  it("charges only after price, acceptance and CPF, then holds the time without booking it", async () => {
    const c = await company(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    const session = await c.tools(ana);
    expect(session.context).toContain("RESERVA PAGA: Sinal de R$ 50,00: é descontado");
    expect(await session.execute("agendar_horario", { inicio: at(10) })).toMatchObject({ ok: false, valor: expect.stringContaining("R$ 50,00") });
    const ask = (extra: object) => session.execute("reservar_com_pix", { inicio: at(10), cpf, aceitou_condicoes: true, ...extra });
    expect(await ask({})).toMatchObject({ ok: false, motivo: expect.stringContaining("diga ao cliente o valor") });
    await c.tell(ana, "O sinal é de R$ 50 e desconta no dia. Posso gerar o Pix?");
    expect((await ask({ aceitou_condicoes: false })).ok).toBe(false);
    expect(await ask({ cpf: undefined })).toMatchObject({ motivo: expect.stringContaining("Falta o CPF") });
    expect(await ask({ cpf: "11111111111" })).toMatchObject({ motivo: expect.stringContaining("não confere") });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(await ask({})).toMatchObject({ ok: true });
    expect(session.outcome.changed).toBe(false);
    expect(session.charge?.state.pixChargeId).toBe((await c.charge(ana)).id);
    expect(await c.booking(ana)).toBeUndefined();
    expect((await c.reserve(bia, 10)).error).toContain("SLOT_UNAVAILABLE");
    const free = await (await c.tools(bia)).execute("ver_horarios", { data: day, hora: "10:00" });
    expect(String(free.horario_pedido)).toContain("indisponível");
    await deliverChargeMessages(client, (await c.charge(ana)).id); await deliverChargeMessages(client, (await c.charge(ana)).id);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(mocks.send.mock.calls[0][1].body);
    expect(sent.choices).toEqual(["Copiar Pix|copy:PIXCODE"]); expect(sent.text).toContain("Guardei esse horário para você até");
    expect((await c.tools(ana)).context).toContain("PIX AGUARDANDO PAGAMENTO");
    expect((await c.tools(ana)).context).not.toContain(cpf);
  });

  it("books once when the payment is real, and ignores a false or wrong notice", async () => {
    const c = await company(), ana = await c.lead("Ana");
    await c.pay(ana);
    expect(await c.hook(ana, "wrong".repeat(8))).toMatchObject({ status: 401 });
    expect(await c.hook(ana)).toMatchObject({ status: 200, body: { result: "open" } });
    expect(await c.booking(ana)).toBeUndefined();
    await c.paid(ana);
    const payment = payments.get((await c.charge(ana)).provider_payment_id)!;
    payment.value = 5; expect(await c.hook(ana)).toMatchObject({ status: 503 }); expect(await c.booking(ana)).toBeUndefined();
    payment.value = 50;
    expect(await c.hook(ana)).toMatchObject({ body: { result: "booked" } });
    await c.hook(ana); await soon(); await sweepCharges(client);
    expect((await db.query("select 1 from customer_agenda_bookings where lead_id=$1", [ana])).rows).toHaveLength(1);
    expect(await c.charge(ana)).toMatchObject({ status: "paid", money: "held", pix_code: null });
    expect((await c.tools(ana)).context).toContain("Sinal de R$ 50,00 pago; cancelando até");
    expect(await processChargeWebhook(client, { payment: { externalReference: "order:1" } }, secret)).toBeNull();
  });

  it("frees an unpaid time, cancels its Pix first and catches a payment whose notice never came", async () => {
    const c = await company(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    await c.pay(ana);
    await db.exec("update customer_agenda_charges set expires_at=now()-interval '1 second'"); await soon();
    mocks.down = true;
    expect(await sweepCharges(client)).toMatchObject({ errors: 1, expired: 0 });
    expect((await c.reserve(bia, 10)).error).toContain("SLOT_UNAVAILABLE");
    mocks.down = false; await soon();
    expect(await sweepCharges(client)).toMatchObject({ expired: 1 });
    expect(payments.get((await c.charge(ana)).provider_payment_id)!.deleted).toBe(true);
    expect(await c.charge(ana)).toMatchObject({ status: "expired", money: "none", tell: "expired" });
    expect((await c.reserve(bia, 10)).data).toBeTruthy();
    await c.pay(bia, 11); await c.paid(bia); await soon();
    expect(await sweepCharges(client)).toMatchObject({ booked: 1 });
  });

  it("a late payment still books a free time; otherwise it pays another time or is given back", async () => {
    const c = await company(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    const late = async (who: string) => { await db.query("select close_agenda_charge($1,'expired',true)", [(await c.charge(who)).id]); };
    await c.pay(ana); await late(ana); await c.paid(ana);
    expect(await c.hook(ana)).toMatchObject({ body: { result: "booked" } });
    await c.pay(bia, 11); await late(bia); await c.reserve(await c.lead("Caio"), 11); await c.paid(bia);
    expect(await c.hook(bia)).toMatchObject({ body: { result: "credit" } });
    expect(await c.charge(bia)).toMatchObject({ money: "credit", tell: "late" });
    const session = await c.tools(bia);
    expect(session.context).toContain("PAGAMENTO SEM HORÁRIO");
    expect(await session.execute("agendar_horario", { inicio: at(14) })).toMatchObject({ ok: true });
    expect(await c.charge(bia)).toMatchObject({ money: "held" });
    expect((await c.booking(bia)).starts_at).toEqual(new Date(at(14)));
  });

  it("gives back in time, keeps after the deadline with a warning, and always gives back when the company cancels", async () => {
    const c = await company(), [ana, bia, caio, duda] = [await c.lead("Ana"), await c.lead("Bia"), await c.lead("Caio"), await c.lead("Duda")];
    for (const [i, who] of [ana, bia, caio, duda].entries()) { await c.pay(who, 9 + i); await c.paid(who); await c.hook(who); }
    expect(await (await c.tools(ana)).execute("cancelar_agendamento", { reserva: "R1" })).toMatchObject({ ok: true, observacao: expect.stringContaining("devolver R$ 50,00") });
    expect(await c.charge(ana)).toMatchObject({ money: "refund_due", refund_reason: "in_time" });
    // From here on the deadline has passed.
    await db.query("update customer_agenda_charges set refund_hours=720 where organization_id=$1", [c.org]);
    const session = await c.tools(bia);
    expect(await session.execute("remarcar_agendamento", { reserva: "R1", novo_inicio: at(15) })).toMatchObject({ ok: false, motivo: expect.stringContaining("prazo para remarcar") });
    expect(await session.execute("cancelar_agendamento", { reserva: "R1" })).toMatchObject({ ok: false, motivo: expect.stringContaining("Nada foi cancelado") });
    expect(await session.execute("cancelar_agendamento", { reserva: "R1", ciente_sem_devolucao: true })).toMatchObject({ ok: true });
    expect(await c.charge(bia)).toMatchObject({ money: "kept" });
    const end = async (who: string, action: string) => { const b = await c.booking(who); await db.query("select update_customer_appointment($1,$2,$3,$4,$5)", [c.org, b.id, b.version, action, randomUUID()]); };
    await end(caio, "cancel"); expect(await c.charge(caio)).toMatchObject({ money: "refund_due", refund_reason: "company" });
    await db.query("update customer_agenda_bookings set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' where id=$1", [(await c.booking(duda)).id]);
    await end(duda, "no_show"); expect(await c.charge(duda)).toMatchObject({ money: "kept" });
  });

  it("tells the customer's button from the responsible's", async () => {
    const c = await company(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    for (const [who, hour, audience, money] of [[ana, 9, "lead", "kept"], [bia, 11, "responsible", "refund_due"]] as const) {
      await c.pay(who, hour); await c.paid(who); await c.hook(who);
      await db.query("update customer_agenda_charges set refund_hours=720 where lead_id=$1", [who]);
      const b = await c.booking(who), phone = `5547888${hour}`;
      await db.query("insert into customer_agenda_notices(organization_id,booking_id,booking_version,audience,recipient_phone,kind,due_at) values($1,$2,$3,$4,$5,'reminder',now())", [c.org, b.id, b.version, audience, phone]);
      await db.query("select update_customer_appointment($1,$2,$3,'cancel',$4)", [c.org, b.id, b.version, phone]);
      expect((await c.charge(who)).money).toBe(money);
    }
  });

  it("moves the payment along with the booking inside the deadline", async () => {
    const c = await company(), ana = await c.lead("Ana");
    await c.pay(ana); await c.paid(ana); await c.hook(ana);
    expect(await (await c.tools(ana)).execute("remarcar_agendamento", { reserva: "R1", novo_inicio: at(15) })).toMatchObject({ ok: true });
    expect(await c.charge(ana)).toMatchObject({ money: "held", booking_id: (await c.booking(ana)).id });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("refunds once, and never repeats an order without a clear answer", async () => {
    const c = await company(), ana = await c.lead("Ana");
    await c.pay(ana); await c.paid(ana); await c.hook(ana);
    const id = (await c.charge(ana)).id;
    await expect(refundCharge(client, c.org, id, "u")).rejects.toThrow("Cancele o agendamento");
    await (await c.tools(ana)).execute("cancelar_agendamento", { reserva: "R1" });
    await expect(refundCharge(client, randomUUID(), id, "u")).rejects.toThrow("não encontrado");
    mocks.refund.mockRejectedValueOnce(new AsaasDirectError(true, false));
    await expect(refundCharge(client, c.org, id, "u")).rejects.toThrow("não aceitou");
    expect(await c.charge(ana)).toMatchObject({ money: "refund_due", problem: "refund_refused" });
    mocks.refund.mockRejectedValueOnce(new AsaasDirectError(false, false));
    expect(await refundCharge(client, c.org, id, "u")).toBe("refunding");
    await expect(refundCharge(client, c.org, id, "u")).rejects.toThrow("em devolução");
    payments.get((await c.charge(ana)).provider_payment_id)!.status = "REFUNDED"; await soon(); await sweepCharges(client);
    expect(await c.charge(ana)).toMatchObject({ money: "refunded", tell: "refunded" });
    expect(mocks.refund).toHaveBeenCalledTimes(2);
  });

  it("changes the time of an unpaid Pix, checks it on request and gives up on request", async () => {
    const c = await company(), ana = await c.lead("Ana");
    await c.pay(ana, 10); const old = await c.charge(ana);
    expect(await c.pay(ana, 11)).toMatchObject({ ok: true });
    expect(payments.get(old.provider_payment_id)!.deleted).toBe(true);
    expect((await db.query("select 1 from customer_agenda_charges where lead_id=$1 and status='waiting'", [ana])).rows).toHaveLength(1);
    const act = async (acao: string) => (await c.tools(ana)).execute("pagamento_da_reserva", { acao });
    expect(await act("conferir")).toMatchObject({ pago: false });
    expect(await act("desistir")).toMatchObject({ ok: true });
    await c.pay(ana, 12); await c.paid(ana);
    expect(await act("desistir")).toMatchObject({ ok: false, motivo: expect.stringContaining("já foi pago") });
    expect((await c.booking(ana)).status).toBe("booked");
  });

  it("never keeps the calendar closed when the Pix cannot be created", async () => {
    const c = await company(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    mocks.create.mockRejectedValueOnce(new AsaasPixCreationError("x", true, null, { category: "invalid_data", field: "customer_document", stage: "customer_create" } as never));
    expect(await c.pay(ana)).toMatchObject({ ok: false, motivo: expect.stringContaining("CPF") });
    mocks.create.mockRejectedValueOnce(new AsaasPixCreationError("x", false));
    expect(await c.pay(ana)).toMatchObject({ ok: false });
    expect(await c.charge(ana)).toMatchObject({ status: "cancelled" });
    expect((await c.charge(ana)).verify_due).toBeTruthy();
    expect((await c.reserve(bia, 10)).data).toBeTruthy();
    mocks.connected = false; await db.query("delete from sales_catalog_payment_integrations where organization_id=$1", [c.org]);
    expect((await c.tools(ana)).context).toContain("pagamento está indisponível");
  });

  it("charges by person and by history, and keeps phone calls without payment", async () => {
    const t = await company({ kind: "table", amount: 20, perPerson: true, mode: "fee" }), ana = await t.lead("Ana");
    expect(await (await t.tools(ana)).execute("agendar_horario", { inicio: at(10), pessoas: 4 })).toMatchObject({ ok: false, valor: expect.stringContaining("Taxa de reserva de R$ 80,00") });
    const h = await company({ audience: "new_or_missed" }), old = await h.lead("Antiga");
    expect((await h.reserve(old, 9, true)).error).toBe("PAYMENT_REQUIRED");
    const b = (await h.reserve(old, 9)).data!; await db.query("update customer_agenda_bookings set status='completed' where id=$1", [b.id]);
    expect((await h.reserve(old, 10, true)).data).toBeTruthy();
    const voice = await h.tools(await h.lead("Novo"), true);
    expect(voice.declarations.map(d => d.name)).not.toContain("reservar_com_pix");
    expect(await voice.execute("agendar_horario", { inicio: at(12) })).toMatchObject({ ok: false, motivo: expect.stringContaining("por mensagem no WhatsApp") });
    expect(chargeTotal({ amount: 19.9, perPerson: true }, 3)).toBe(59.7);
    expect(chargeExplained("full", 80)).toContain("valor inteiro"); expect(refundRule(48)).toContain("2 dias");
  });
});
