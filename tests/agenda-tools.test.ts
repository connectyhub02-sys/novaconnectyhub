import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));
import * as voiceBrief from "../src/lib/voice-pilot/brief";
import * as agenda from "../src/lib/automations/agenda";
import * as agendaPool from "../src/lib/automations/agenda-pool";
import * as calendarView from "../src/lib/automations/calendar-view";
import * as agendaActivation from "../src/lib/automations/agenda-activation";
import type * as Agent from "../src/lib/automations/agenda-agent";
import { commerceDatabase } from "./helpers/commerce-database";
import { serverModuleHarness } from "./helpers/server-module-harness";

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2030-09-15T12:00:00Z")); });
afterEach(() => vi.useRealTimers());

const monday13 = "2030-09-16T13:00:00-03:00";

function fixture(options: { leadName?: string | null; bookings?: Array<Record<string, unknown>>; offers?: Array<Record<string, unknown>>; enabled?: boolean } = {}) {
  const f = commerceDatabase({
    customer_agenda_settings: [{ organization_id: "org", enabled: options.enabled ?? true, timezone: "America/Sao_Paulo", default_resource_id: "resource" }],
    customer_agenda_resources: [{ organization_id: "org", id: "resource", name: "Clínica", service_name: "Limpeza de pele", enabled: true, kind: "service", duration_minutes: 60, capacity: 1, weekly_hours: [{ days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" }], blocked_dates: [], location_address: "Rua de teste, 123", location_url: null }],
    customer_agenda_bookings: options.bookings ?? [], customer_agenda_blocks: [], customer_agenda_offers: options.offers ?? [], customer_agenda_turns: [],
    leads: [{ id: "lead", organization_id: "org", display_name: options.leadName ?? null }],
  });
  const rpc = vi.fn(async (name: string, p: Record<string, unknown>) => {
    if (name === "update_customer_appointment") {
      const booking = f.tables.customer_agenda_bookings.find(row => row.id === p.p_booking)!;
      Object.assign(booking, { status: p.p_action === "cancel" ? "cancelled" : "booked", confirmed_at: p.p_action === "confirm" ? "2030-09-15T12:00:00Z" : null, version: Number(booking.version) + 1 });
      return { data: booking, error: null };
    }
    const taken = f.tables.customer_agenda_bookings.some(row => row.status === "booked" && row.id !== p.p_replace && Date.parse(String(row.starts_at)) === Date.parse(String(p.p_start)));
    if (taken) return { data: null, error: { message: "SLOT_UNAVAILABLE" } };
    const end = new Date(Date.parse(String(p.p_start)) + 3600000).toISOString();
    if (p.p_replace) {
      const booking = f.tables.customer_agenda_bookings.find(row => row.id === p.p_replace)!;
      Object.assign(booking, { starts_at: p.p_start, ends_at: end, version: Number(booking.version) + 1 });
      return { data: booking, error: null };
    }
    const booking = { id: `booking-${f.tables.customer_agenda_bookings.length + 1}`, organization_id: "org", resource_id: p.p_resource, lead_id: p.p_lead, starts_at: p.p_start, ends_at: end, party_size: p.p_party, status: "booked", request_key: p.p_key, version: 1, confirmed_at: null, appointment_context: { service_name: "Limpeza de pele", location_address: "Rua de teste, 123" } };
    f.tables.customer_agenda_bookings.push(booking);
    return { data: booking, error: null };
  });
  const client = { rpc, from(table: string) {
    const q = f.client.from(table);
    return Object.assign(q, { delete: () => { f.tables[table] = []; return q; } });
  } };
  const agendaModule = serverModuleHarness<typeof Agent>("src/lib/automations/agenda-agent.ts", { "@/lib/voice-pilot/brief":voiceBrief, "./agenda-series": { listSeries: async () => [] }, "./agenda": agenda, "./agenda-activation": agendaActivation, "./agenda-pool": agendaPool, "./calendar-view": calendarView, "@/lib/billing/gemini-metering": { meterGeminiGenerationUsage: vi.fn() } }, [], { Date });
  const assertCurrent = vi.fn(async () => {});
  const prepare = (extra: Pick<Parameters<typeof agendaModule.prepareAgendaTools>[0],"appointmentItems"|"storeItemId"|"voice"> = {}) => agendaModule.prepareAgendaTools({ ...extra, client: client as never, organizationId: "org", conversationId: "chat", leadId: "lead", leadName: options.leadName === undefined ? "Ana" : options.leadName, agentId: "agent", runId: "run", assertCurrent });
  return { ...f, rpc, prepare, assertCurrent };
}

const existing = (extra: Record<string, unknown> = {}) => ({ id: "booked-1", organization_id: "org", resource_id: "resource", lead_id: "lead", starts_at: "2030-09-17T13:00:00.000Z", ends_at: "2030-09-17T14:00:00.000Z", party_size: 1, status: "booked", version: 3, confirmed_at: null, appointment_context: { catalog_item_id: "item-1" }, ...extra });

describe("agenda by tools (flag v2): the agent interprets, the calendar decides", () => {
  it("preserves the linked item even outside the first 20 and rejects stale links before writing", async () => {
    const f = fixture();
    const appointmentItems = Array.from({length: 25}, (_, i) => ({id:"item-"+i,title:"Casa",resourceId:"resource"}));
    const invalid = await f.prepare({ appointmentItems,storeItemId:null });
    expect(await invalid.execute("agendar_horario",{servico:"S1",inicio:monday13})).toMatchObject({ok:false});
    expect(f.rpc).not.toHaveBeenCalled();
    const s = await f.prepare({ appointmentItems,storeItemId:"item-24" });
    expect(s.context).toContain("I1 = Casa");
    expect(s.context).not.toContain("I2 = Casa");
    expect(await s.execute("agendar_horario",{inicio:monday13})).toMatchObject({ok:true});
    expect(f.rpc).toHaveBeenCalledWith("reserve_customer_appointment_item",expect.objectContaining({p_item:"item-24"}));
  });

  it("gives the agent facts by short reference, never internal IDs, plus the tool rules", async () => {
    const f = fixture({ bookings: [existing()] });
    const session = await f.prepare();
    expect(session.enabled).toBe(true);
    expect(session.declarations.map(tool => tool.name)).toEqual(["ver_horarios", "agendar_horario", "remarcar_agendamento", "cancelar_agendamento", "confirmar_presenca", "criar_horario_fixo", "encerrar_horario_fixo"]);
    expect(session.context).toContain("S1 = Limpeza de pele (60 min)");
    expect(session.context).toContain("R1 = Limpeza de pele em terça-feira, 17/09");
    expect(session.context).toContain("Só diga que agendou, remarcou, cancelou ou confirmou depois que a ferramenta devolver ok");
    expect(session.context).not.toContain("booked-1");
    expect(session.context).not.toContain("resource");
  });

  it("lists real free slots without reserving anything", async () => {
    const f = fixture();
    const session = await f.prepare();
    const result = await session.execute("ver_horarios", { data: "2030-09-16" });
    expect(result.ok).toBe(true);
    const slots = result.horarios as Array<{ inicio: string; quando: string }>;
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every(slot => slot.inicio.startsWith("2030-09-16"))).toBe(true);
    expect(f.rpc).not.toHaveBeenCalled();
    expect(session.outcome.changed).toBe(false);
  });

  it("tells every free hour of the day, so an open hour outside the suggestions is never denied", async () => {
    const f = fixture();
    const session = await f.prepare();
    const result = await session.execute("ver_horarios", { data: "2030-09-16" });
    expect(String(result.todos_os_livres_do_dia)).toMatch(/09:00.*15:00.*17:00/);
    expect(await session.execute("ver_horarios", { data: "2030-09-16", hora: "15:00" })).toMatchObject({ ok: true, horario_pedido: "livre" });
    expect(JSON.stringify(session.declarations[0].parameters)).toContain('"hora"');
  });

  it("says it is a holiday instead of calling the day full", async () => {
    const f = fixture();
    f.tables.customer_agenda_resources[0].closed_on_holidays = true;
    const session = await f.prepare();
    expect(await session.execute("ver_horarios", { data: "2030-11-15" })).toMatchObject({ ok: false, motivo: expect.stringContaining("Proclamação da República") });
  });

  it("books the slot the customer chose and returns the calendar's own confirmation", async () => {
    const f = fixture();
    const session = await f.prepare();
    const result = await session.execute("agendar_horario", { servico: "S1", inicio: monday13 });
    expect(result).toMatchObject({ ok: true, agendamento: { servico: "Limpeza de pele", local: "Rua de teste, 123" } });
    expect(String((result.agendamento as Record<string, string>).quando)).toContain("13:00");
    expect(f.rpc).toHaveBeenCalledWith("reserve_customer_appointment_item", expect.objectContaining({ p_resource: "resource", p_start: "2030-09-16T16:00:00.000Z", p_key: "agent:run:resource:2030-09-16T16:00:00.000Z", p_replace: null }));
    expect(f.assertCurrent).toHaveBeenCalled();
    expect(session.outcome).toMatchObject({ changed: true, bookingId: "booking-1" });
  });

  it("asks for the name before booking and saves it when the customer gives it", async () => {
    const f = fixture({ leadName: null });
    const session = await f.prepare();
    expect(await session.execute("agendar_horario", { inicio: monday13 })).toMatchObject({ ok: false, motivo: expect.stringContaining("Falta o nome") });
    expect(f.rpc).not.toHaveBeenCalled();
    expect((await session.execute("agendar_horario", { inicio: monday13, nome_cliente: "Beatriz" })).ok).toBe(true);
    expect(f.tables.leads[0].display_name).toBe("Beatriz");
  });

  it("refuses a taken or malformed time, offers alternatives and records nothing", async () => {
    const f = fixture({ bookings: [existing({ lead_id: "other", starts_at: "2030-09-16T16:00:00.000Z", ends_at: "2030-09-16T17:00:00.000Z" })] });
    const session = await f.prepare();
    const taken = await session.execute("agendar_horario", { inicio: monday13 });
    expect(taken).toMatchObject({ ok: false, motivo: expect.stringContaining("não está livre") });
    expect((taken.alternativas as unknown[]).length).toBeGreaterThan(0);
    expect(await session.execute("agendar_horario", { inicio: "segunda às 13h" })).toMatchObject({ ok: false });
    expect(session.outcome.changed).toBe(false);
  });

  it("reschedules, cancels and confirms only the lead's own booking by reference", async () => {
    const f = fixture({ bookings: [existing()] });
    const session = await f.prepare();
    expect(await session.execute("cancelar_agendamento", { reserva: "R7" })).toMatchObject({ ok: false });
    const moved = await session.execute("remarcar_agendamento", { reserva: "R1", novo_inicio: "2030-09-18T10:00:00-03:00" });
    expect(moved.ok).toBe(true);
    expect(f.rpc).toHaveBeenCalledWith("reserve_customer_appointment_item", expect.objectContaining({ p_replace: "booked-1", p_version: 3, p_item: "item-1" }));
    expect((await session.execute("confirmar_presenca", { reserva: "R1" })).ok).toBe(true);
    expect(f.rpc).toHaveBeenCalledWith("update_customer_appointment", expect.objectContaining({ p_booking: "booked-1", p_version: 4, p_action: "confirm", p_actor: "lead:lead" }));
    expect((await session.execute("cancelar_agendamento", { reserva: "R1" })).ok).toBe(true);
    expect(await session.execute("confirmar_presenca", { reserva: "R1" })).toMatchObject({ ok: false, motivo: expect.stringContaining("cancelada") });
  });

  it("tells the agent when the responsible asked to reschedule", async () => {
    const f = fixture({ bookings: [existing()], offers: [{ organization_id: "org", conversation_id: "chat", lead_id: "lead", replace_booking_id: "booked-1", expires_at: "2030-09-16T12:00:00Z" }] });
    const session = await f.prepare();
    expect(session.context).toContain("O responsável pediu para remarcar a reserva R1");
  });

  it("limits WhatsApp reservations to the selected attendant or panel-only mode",async()=>{
    const f=fixture();
    Object.assign(f.tables.customer_agenda_settings[0],{booking_agent_id:"other"});
    expect((await f.prepare()).enabled).toBe(false);
    Object.assign(f.tables.customer_agenda_settings[0],{booking_agent_id:"agent"});
    expect((await f.prepare()).enabled).toBe(true);
    Object.assign(f.tables.customer_agenda_settings[0],{whatsapp_enabled:false});
    expect((await f.prepare()).enabled).toBe(false);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it("identifies tables and asks for a valid party size",async()=>{
    const f=fixture();
    Object.assign(f.tables.customer_agenda_resources[0],{name:"Mesa 1",service_name:"Reserva",kind:"table",capacity:4});
    const s=await f.prepare();
    expect(s.context).toContain("Mesa 1, até 4 pessoas");
    expect((await s.execute("ver_horarios",{})).motivo).toContain("pessoas");
    expect((await s.execute("ver_horarios",{pessoas:5})).ok).toBe(false);
    expect((await s.execute("ver_horarios",{pessoas:4})).ok).toBe(true);
    expect(f.rpc).not.toHaveBeenCalled();
  });

  it("offers no tools when the company does not schedule", async () => {
    const f = fixture({ enabled: false });
    const session = await f.prepare();
    expect(session.enabled).toBe(false);
    expect(session.declarations).toEqual([]);
    expect(session.context).toContain("A EMPRESA NÃO TEM AGENDAMENTO");
  });
});

describe("runtime wiring of the agenda tools", () => {
  const source = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8").replace(/\r\n/g, "\n");
  it("skips the phrase filter on the v2 path and passes the tools to both generation paths", () => {
    const run = source.slice(source.indexOf("const agendaByTool ="), source.indexOf("const cachedAiResponse = readCachedRunResponse"));
    expect(run).toContain("orderToolsV2(context)");
    expect(run).toContain("prepareAgendaTools({");
    // The old phrase-gated turn stays only for instances without the flag.
    expect(run.slice(run.indexOf("let agendaTurn"), run.indexOf("processAgendaTurn"))).toContain("= agendaByTool");
    expect(source).toContain("humanHandoffTool: handoffByTool,\n      extraTools,\n");
    expect(source).toContain("agendaTools ? agendaTools.execute(name, args)");
    expect(source).toContain("humanHandoffTool: handoffByTool, extraTools })");
  });
  it("treats the calendar's write, not the model's words, as the booking fact", () => {
    expect(source).toContain("if (agendaByTool && agendaTurn && aiResponse.agendaChange)");
    expect(source).toContain("runtime_response_agenda_change: response.agendaChange ?? null");
  });
});

describe("agenda during a phone call", () => {
  it("answers about the exact hour, confirms aloud and books once", async () => {
    const f = fixture();
    const session = await f.prepare({ voice: true });
    expect(session.context).toContain("AGENDA NESTA LIGAÇÃO");
    expect(session.context).not.toContain("sem pedir confirmação extra");
    const { appointmentTools } = await import("@/lib/voice-pilot/appointments");
    const call = appointmentTools(session, true, () => true, async () => ({ envio: "WhatsApp" }));
    const use = (id: string, tool_name: string, parameters: Record<string, unknown>) => call.invoke({ tool_call_id: id, tool_name, parameters });
    const look = await use("1", "ver_horarios", { data: "2030-09-16", hora: "10:00" });
    expect(look).toMatchObject({ ok: true, horario_pedido: "livre" });
    const inicio = "2030-09-16T10:00:00-03:00";
    expect(await use("2", "agendar_horario", { servico: "S1", inicio })).toMatchObject({ ok: false });
    expect(await use("3", "agendar_horario", { servico: "S1", inicio, confirmado: true })).toMatchObject({ ok: true, reserva: "R1" });
    expect(await use("4", "agendar_horario", { servico: "S1", inicio, confirmado: true })).toMatchObject({ ok: false });
    expect(f.rpc).toHaveBeenCalledTimes(1);
    await use("5", "ver_horarios", { reserva: "R1", data: "2030-09-16", hora: "11:00" });
    expect(await use("6", "remarcar_agendamento", { reserva: "R1", novo_inicio: "2030-09-16T11:00:00-03:00", confirmado: true })).toMatchObject({ ok: true });
    expect(await use("7", "ver_horarios", { data: "2030-09-16", hora: "03:00" })).toMatchObject({ horario_pedido: "indisponível, ofereça outro" });
  });
});
