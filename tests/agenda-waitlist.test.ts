import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { agendaDatabase } from "./helpers/agenda-database";
import { agendaClient } from "./helpers/agenda-client";

const mocks = vi.hoisted(() => ({ send: vi.fn(), contact: vi.fn(), notice: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({ fetchWhatsappOutbound: mocks.send }));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://wa.test" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "token" }));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: async () => ({ allowed: true }) }));
vi.mock("@/lib/whatsapp/conversation-sender", () => ({ resolveConversationSender: async () => ({ whatsappInstanceId: "00000000-0000-4000-8000-0000000000aa", agentId: null, conversation: null }) }));
vi.mock("@/lib/automations/lead-contact-preferences", () => ({ prepareLeadContact: mocks.contact }));
vi.mock("@/lib/whatsapp/agent-event-notice", () => ({ generateAgentEventNotice: mocks.notice }));
import { answerWaitlistOffer, joinWaitlist, listWaitlist, readWaitlistWindow, sweepWaitlist, waitlistMessage, waitlistOpenings } from "@/lib/automations/agenda-waitlist";
import { handleAgendaActionReply } from "@/lib/automations/agenda-action-replies";
import { waitlistPeriod } from "@/lib/automations/agenda-waitlist-view";
import { prepareAgendaTools } from "@/lib/automations/agenda-agent";

const HOUR = 3600000, zone = "America/Sao_Paulo";
let db: PGlite, client: never;
// Noon of today in the company's zone: inside the hours in which customers are written to.
const dayOf = (ms: number) => new Date(ms - 3 * HOUR).toISOString().slice(0, 10);
const noon = Date.parse(`${dayOf(Date.now() + 24 * HOUR)}T12:00:00-03:00`);
const day = dayOf(noon + 48 * HOUR), at = (hour: number, on = day) => `${on}T${String(hour).padStart(2, "0")}:00:00-03:00`;

beforeAll(async () => {
  db = await agendaDatabase();
  await db.exec("alter table leads add column if not exists display_name text, add column if not exists phone_number text, add column if not exists channel text; alter table whatsapp_instances add column if not exists instance_token_encrypted text; alter table agent_registry add column if not exists persona_name text, add column if not exists name text; create table if not exists conversation_messages(id uuid default gen_random_uuid(),organization_id uuid,conversation_id uuid,lead_id uuid,whatsapp_instance_id uuid,provider text,provider_message_id text,direction text,message_type text,text_content text,occurred_at timestamptz,payload jsonb)");
  client = agendaClient(db) as never;
}, 45000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  vi.clearAllMocks(); mocks.contact.mockResolvedValue("https://site.test/contato"); mocks.notice.mockResolvedValue(null);
  mocks.send.mockImplementation(async () => new Response('{"id":"m1"}'));
  await db.exec("delete from customer_agenda_waitlist; update whatsapp_instances set organization_id=organization_id");
});

async function company(people = 1, kind = "service", capacity = 1) {
  const org = randomUUID();
  await db.query("insert into organizations(id) values($1)", [org]);
  await db.query("insert into customer_agenda_settings(organization_id,enabled,timezone,join_tables) values($1,true,$2,false)", [org, zone]);
  await db.query("insert into whatsapp_instances(id,organization_id,status,instance_token_encrypted) values('00000000-0000-4000-8000-0000000000aa',$1,'connected','x') on conflict (id) do update set organization_id=excluded.organization_id", [org]);
  const resources: string[] = [];
  for (let i = 0; i < people; i++) resources.push((await db.query<{ id: string }>("insert into customer_agenda_resources(organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours,pooled) values($1,$2,'Corte',$3,60,$4,$5,$6) returning id",
    [org, "Pessoa " + i, kind, capacity, JSON.stringify([{ days: [1, 2, 3, 4, 5, 6, 7], start: "09:00", end: "12:00" }]), people > 1])).rows[0].id);
  let n = 0;
  const lead = async (name: string) => { const id = randomUUID(); await db.query("insert into leads(id,organization_id,display_name,phone_number,status) values($1,$2,$3,$4,'active')", [id, org, name, `55479${String(10000000 + ++n)}`]); return id; };
  const book = async (who: string, hour: number, resource = resources[0], on = day) => (await db.query<{ b: { id: string; version: number } }>("select reserve_customer_appointment($1,$2,$3,$4,1,$5) b", [org, resource, who, at(hour, on), randomUUID()])).rows[0].b;
  const cancel = (b: { id: string; version: number }) => db.query("select update_customer_appointment($1,$2,$3,'cancel','lead')", [org, b.id, b.version]);
  const wait = (who: string, extra: object = {}) => joinWaitlist(client, { org, leadId: who, resourceIds: resources, party: 1, first_day: day, last_day: day, from_time: null, to_time: null, ...extra });
  const full = async () => { const owner = await lead("Ocupante"), out = []; for (const r of resources) for (const h of [9, 10, 11]) out.push(await book(owner, h, r)); return out; };
  const state = async (who: string) => (await db.query<{ status: string; offered_start: Date; offer_expires_at: Date; offer_token: string; problem: string; attempts: number }>("select * from customer_agenda_waitlist where lead_id=$1", [who])).rows[0];
  const phone = async (who: string) => (await db.query<{ phone_number: string }>("select phone_number from leads where id=$1", [who])).rows[0].phone_number;
  return { org, resources, lead, book, cancel, wait, full, state, phone };
}
const sent = () => mocks.send.mock.calls.map(call => JSON.parse(call[1].body) as { number: string; text: string; choices: string[] });

describe("waiting list", () => {
  it("offers what a cancellation opened to the first in line, and holds it from everyone else", async () => {
    const c = await company(), [nine, ten] = await c.full(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    await c.wait(ana); await c.wait(bia);
    expect(await sweepWaitlist(client, noon)).toMatchObject({ offered: 0 });
    expect(await sweepWaitlist(client, noon)).toMatchObject({ offered: 0 });
    void nine; await c.cancel(ten);
    expect(await sweepWaitlist(client, noon)).toMatchObject({ offered: 1 });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].number).toBe(await c.phone(ana));
    expect(sent()[0].choices.map(x => x.split("|")[0])).toEqual(["Quero essa vaga", "Não posso", "Sair da lista"]);
    expect((await c.state(ana)).status).toBe("offered");
    expect((await c.state(bia)).status).toBe("waiting");
    await expect(c.book(bia, 10)).rejects.toThrow("SLOT_UNAVAILABLE");
    const window = { first_day: day, last_day: day, from_time: null, to_time: null, resource_ids: c.resources, party_size: 1 };
    expect(await waitlistOpenings(client, c.org, zone, { ...window, lead_id: bia })).toHaveLength(0);
    expect(await waitlistOpenings(client, c.org, zone, { ...window, lead_id: ana })).toHaveLength(1);
    await sweepWaitlist(client, noon); expect(sent()).toHaveLength(1);
  });

  it("books for who accepts, once, and passes to the next after a no or a silence", async () => {
    const c = await company(), booked = await c.full(), [ana, bia, caio] = [await c.lead("Ana"), await c.lead("Bia"), await c.lead("Caio")];
    for (const who of [ana, bia, caio]) await c.wait(who);
    await c.cancel(booked[1]); await sweepWaitlist(client, noon);
    const answer = async (who: string, action: "take" | "pass" | "leave", token?: string) => answerWaitlistOffer(client, { organizationId: c.org, phone: await c.phone(who), token: token ?? (await c.state(who)).offer_token, action });
    expect(await answerWaitlistOffer(client, { organizationId: c.org, phone: await c.phone(bia), token: (await c.state(ana)).offer_token, action: "take" })).toBeNull();
    expect(await answer(ana, "pass")).toMatchObject({ result: "waiting" });
    await sweepWaitlist(client, noon);
    expect(sent()[1].number).toBe(await c.phone(bia));
    expect((await c.state(ana)).status).toBe("waiting");
    // No answer until the deadline.
    await db.query("update customer_agenda_waitlist set offer_expires_at=now()-interval '1 second' where lead_id=$1", [bia]);
    expect(await sweepWaitlist(client, noon)).toMatchObject({ missed: 1, offered: 1 });
    expect(sent()[2].number).toBe(await c.phone(caio));
    expect(await answer(caio, "take")).toMatchObject({ result: "booked" });
    expect(await answer(caio, "take")).toMatchObject({ result: "booked" });
    expect((await c.state(caio)).status).toBe("booked");
    expect((await db.query("select 1 from customer_agenda_bookings where lead_id=$1 and status='booked'", [caio])).rows).toHaveLength(1);
    expect((await db.query("select 1 from customer_agenda_events e join customer_agenda_bookings b on b.id=e.booking_id where b.lead_id=$1 and e.event_type='booked'", [caio])).rows).toHaveLength(1);
    // Bia answers late: the time is gone and she keeps waiting.
    expect(await answer(bia, "take")).toMatchObject({ result: "gone" });
    expect(await answer(ana, "leave")).toMatchObject({ result: "left" });
    await sweepWaitlist(client, noon); expect(sent()).toHaveLength(3);
  });

  it("a late yes still works while nobody took the time", async () => {
    const c = await company(), booked = await c.full(), ana = await c.lead("Ana");
    await c.wait(ana); await c.cancel(booked[0]); await sweepWaitlist(client, noon);
    await db.query("update customer_agenda_waitlist set offer_expires_at=now()-interval '1 second' where lead_id=$1", [ana]);
    await sweepWaitlist(client, noon);
    expect(sent()).toHaveLength(1);
    expect(await answerWaitlistOffer(client, { organizationId: c.org, phone: await c.phone(ana), token: (await c.state(ana)).offer_token, action: "take" })).toMatchObject({ result: "booked" });
  });

  it("trades the current booking for the better one and frees the old time", async () => {
    const c = await company(), booked = await c.full(), ana = await c.lead("Ana"), bia = await c.lead("Bia"), next = dayOf(noon + 72 * HOUR);
    const hers = await c.book(ana, 9, c.resources[0], next);
    await c.wait(ana, { replaceBookingId: hers.id });
    for (const h of [10, 11]) await c.book(await c.lead("X"), h, c.resources[0], next);
    await c.wait(bia, { first_day: next, last_day: next });
    await c.cancel(booked[2]); await sweepWaitlist(client, noon);
    expect(sent()[0].text).toContain("Ela entra no lugar do seu horário de");
    await answerWaitlistOffer(client, { organizationId: c.org, phone: await c.phone(ana), token: (await c.state(ana)).offer_token, action: "take" });
    const mine = (await db.query<{ id: string; starts_at: Date }>("select id,starts_at from customer_agenda_bookings where lead_id=$1 and status='booked'", [ana])).rows;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ id: hers.id, starts_at: new Date(at(11)) });
    await sweepWaitlist(client, noon);
    expect(sent()[1].number).toBe(await c.phone(bia));
  });

  it("waits for the morning, respects the hours the customer accepts and who asked to stop", async () => {
    const c = await company(), booked = await c.full(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    await c.wait(ana, { from_time: "11:00", to_time: "11:30" }); await c.wait(bia);
    await c.cancel(booked[0]);
    expect(await sweepWaitlist(client, noon + 10 * HOUR)).toMatchObject({ offered: 0 });
    mocks.contact.mockResolvedValueOnce(null);
    await sweepWaitlist(client, noon);
    expect((await c.state(ana)).status).toBe("waiting");
    expect((await c.state(bia)).status).toBe("left");
    expect(sent()).toHaveLength(0);
  });

  it("gives the time back and tries later when WhatsApp refuses, and stops when switched off", async () => {
    const c = await company(), booked = await c.full(), ana = await c.lead("Ana");
    await c.wait(ana); await c.cancel(booked[0]);
    mocks.send.mockResolvedValueOnce(new Response("", { status: 500 }));
    await sweepWaitlist(client, noon);
    expect(await c.state(ana)).toMatchObject({ status: "waiting", problem: "delivery_refused", attempts: 1 });
    await c.book(await c.lead("Outro"), 9);
    await db.query("update customer_agenda_settings set waitlist_minutes=0 where organization_id=$1", [c.org]);
    await c.cancel(booked[1]);
    expect(await sweepWaitlist(client, noon)).toMatchObject({ offered: 0 });
  });

  it("reopens for blocks removed and holds one place of a shared class, not all", async () => {
    const c = await company(1, "service", 2), ana = await c.lead("Ana"), others = [await c.lead("A"), await c.lead("B"), await c.lead("C")];
    const first = await c.book(others[0], 9); await c.book(others[1], 9);
    await c.wait(ana, { from_time: "09:00", to_time: "09:01" });
    await sweepWaitlist(client, noon); expect(sent()).toHaveLength(0);
    await c.cancel(first); await sweepWaitlist(client, noon); expect(sent()).toHaveLength(1);
    await expect(c.book(others[2], 9)).rejects.toThrow("SLOT_UNAVAILABLE");
    await c.book(others[2], 10);
    const block = (await db.query<{ b: { id: string } }>("select block_customer_agenda($1,$2,$3,$4,'Folga',$5) b", [c.org, c.resources[0], at(11), at(12), randomUUID()])).rows[0].b;
    const bia = await c.lead("Bia"); await c.wait(bia, { from_time: "11:00", to_time: "11:30" });
    await sweepWaitlist(client, noon); expect(sent()).toHaveLength(1);
    await db.query("delete from customer_agenda_blocks where id=$1", [block.id]);
    await sweepWaitlist(client, noon); expect(sent()).toHaveLength(2);
  });

  it("keeps the place in line when the customer changes the days, and closes when they book", async () => {
    const c = await company(2); await c.full(); const ana = await c.lead("Ana");
    const first = await c.wait(ana);
    expect(await c.wait(ana, { last_day: dayOf(noon + 72 * HOUR) })).toEqual({ id: first.id, updated: true });
    expect(await listWaitlist(client, c.org)).toHaveLength(1);
    await c.book(ana, 9, c.resources[1], dayOf(noon + 72 * HOUR));
    expect((await c.state(ana)).status).toBe("booked");
  });

  it("answers the tapped button in the customer's conversation, never leaking a raw code", async () => {
    const c = await company(), booked = await c.full(), ana = await c.lead("Ana");
    await c.wait(ana); await c.cancel(booked[0]); await sweepWaitlist(client, noon);
    const token = (await c.state(ana)).offer_token, tap = async (phone: string) => handleAgendaActionReply(client, { organizationId: c.org, instanceId: "00000000-0000-4000-8000-0000000000aa", phone, text: "Quero essa vaga", payload: { message: { buttonOrListid: `agenda-wait:${token}:take` } } });
    expect(await tap("5547900000000")).toBe(true);
    expect((await c.state(ana)).status).toBe("offered");
    expect(await tap(await c.phone(ana))).toBe(true);
    expect((await c.state(ana)).status).toBe("booked");
    expect(sent().at(-1)!.text).toContain("a vaga é sua: Corte");
  });

  it("lets the agent enlist, explain the held time and accept a written yes", async () => {
    const c = await company(), booked = await c.full(), ana = await c.lead("Ana"), agent = randomUUID(), chat = randomUUID();
    await db.query("insert into agent_registry(id,organization_id,name) values($1,$2,'Bia')", [agent, c.org]);
    await db.query("insert into conversations(id,organization_id,lead_id) values($1,$2,$3)", [chat, c.org, ana]);
    const session = () => prepareAgendaTools({ client, organizationId: c.org, conversationId: chat, leadId: ana, leadName: "Ana", agentId: agent, runId: randomUUID(), assertCurrent: async () => {} });
    let s = await session();
    expect(s.declarations.map(d => d.name)).toContain("entrar_lista_espera");
    expect(await s.execute("entrar_lista_espera", { data_inicial: day, data_final: dayOf(noon + 72 * HOUR) })).toMatchObject({ ok: false, horarios: expect.any(Array) });
    expect(await s.execute("entrar_lista_espera", { data_inicial: day })).toMatchObject({ ok: true });
    s = await session(); expect(s.context).toContain("Ainda sem vaga");
    await c.cancel(booked[1]); await sweepWaitlist(client, noon);
    // The real clock may already be past an offer computed for the test's noon: keep it open.
    s = await session(); expect(s.context).toContain("VAGA GUARDADA");
    const inicio = new Date(at(10)).toISOString().replace(".000Z", "Z");
    expect(await s.execute("agendar_horario", { servico: "S1", inicio })).toMatchObject({ ok: true });
    expect((await c.state(ana)).status).toBe("booked");
    await db.query("update customer_agenda_settings set waitlist_minutes=0 where organization_id=$1", [c.org]);
    expect((await session()).declarations.map(d => d.name)).not.toContain("entrar_lista_espera");
  });
});

describe("what the customer accepts", () => {
  it("reads days and hours, and refuses the impossible", () => {
    expect(readWaitlistWindow({ firstDay: "2027-01-05" }, "2027-01-01")).toEqual({ first_day: "2027-01-05", last_day: "2027-01-05", from_time: null, to_time: null });
    expect(readWaitlistWindow({ firstDay: "2027-01-05", fromTime: "13:00" }, "2027-01-01")).toMatchObject({ from_time: "13:00", to_time: "23:59" });
    for (const bad of [{ firstDay: "amanhã" }, { firstDay: "2026-12-01" }, { firstDay: "2027-01-05", lastDay: "2027-03-05" }, { firstDay: "2027-01-05", fromTime: "15:00", toTime: "14:00" }])
      expect(() => readWaitlistWindow(bad, "2027-01-01")).toThrow();
    expect(waitlistPeriod({ first_day: "2027-01-05", last_day: "2027-01-07", from_time: "13:00:00", to_time: "18:00:00" })).toBe("de 05/01 a 07/01, das 13:00 às 18:00");
    expect(waitlistPeriod({ first_day: "2027-01-05", last_day: "2027-01-05", from_time: "18:00:00", to_time: "23:59:00" })).toBe("dia 05/01, a partir das 18:00");
  });
  it("writes the offer with service, day, hour and deadline", () => {
    expect(waitlistMessage({ service: "Corte", person: "Ana", party: 1, start: "2027-01-05T17:00:00Z", expires: new Date(Date.now()).toISOString(), timezone: zone }))
      .toMatch(/^Abriu uma vaga!\nCorte · Ana\n📅 terça-feira, 05\/01, às 14:00\.\nGuardei para você até \d\d:\d\d\. Quer ficar com ela\?$/);
  });
});
