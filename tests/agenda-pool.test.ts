import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { closeAppointments, poolAppointments, reserveFromPool, type AgendaResource } from "../src/lib/automations/agenda";
import { bookablePool, chooseTables, largestParty, poolChoices, sizesLabel, tableNames } from "../src/lib/automations/agenda-pool";
import { prepareAgendaTools } from "../src/lib/automations/agenda-agent";
import { commerceDatabase } from "./helpers/commerce-database";

const all = [1, 2, 3, 4, 5, 6, 7];
const base = { organization_id: "org", service_name: "Reserva de mesa", enabled: true, kind: "table", duration_minutes: 90, weekly_hours: [{ days: all, start: "18:00", end: "23:00" }], blocked_dates: [] };
const table = (n: number, capacity: number, extra = {}) => ({ ...base, id: `m${n}`, name: `Mesa ${String(n).padStart(2, "0")}`, capacity, ...extra }) as unknown as AgendaResource;
const person = (name: string, extra = {}) => ({ ...base, id: name, name, kind: "service", service_name: "Corte", duration_minutes: 30, capacity: 1, weekly_hours: [{ days: all, start: "09:00", end: "18:00" }], ...extra }) as unknown as AgendaResource;
const at = (hour: string, day = "2030-09-16") => new Date(`${day}T${hour}:00-03:00`);
const busy = (resource: string, hour: string, minutes = 90, extra = {}) => ({ id: `${resource}-${hour}`, organization_id: "org", lead_id: "other", resource_id: resource, status: "booked", starts_at: at(hour).toISOString(), ends_at: new Date(+at(hour) + minutes * 60000).toISOString(), party_size: 1, version: 1, ...extra });

function house(resources: AgendaResource[], bookings: Array<Record<string, unknown>> = [], join = false) {
  const f = commerceDatabase({ customer_agenda_settings: [{ organization_id: "org", enabled: true, timezone: "America/Sao_Paulo", default_resource_id: null, join_tables: join }],
    customer_agenda_resources: resources as never, customer_agenda_bookings: bookings, customer_agenda_blocks: [], customer_agenda_offers: [], leads: [{ id: "lead", organization_id: "org" }] });
  const lost = new Set<string>();
  const rpc = vi.fn(async (_: string, p: Record<string, unknown>) => {
    if (lost.delete(String(p.p_resource))) { f.tables.customer_agenda_bookings.push(busy(String(p.p_resource), "20:00")); return { data: null, error: { message: "SLOT_UNAVAILABLE" } }; }
    const row = { ...busy(String(p.p_resource), "20:00"), id: `new-${rpc.mock.calls.length}`, starts_at: p.p_start, joined_resources: p.p_joined ?? [], party_size: p.p_party, lead_id: p.p_lead, request_key: p.p_key };
    f.tables.customer_agenda_bookings.push(row);
    return { data: row, error: null };
  });
  const client = { rpc, from: (name: string) => { const q = f.client.from(name); return Object.assign(q, { delete: () => q }); } } as never;
  const tools = () => prepareAgendaTools({ client, organizationId: "org", conversationId: "chat", leadId: "lead", leadName: "Ana", agentId: "agent", runId: "run", assertCurrent: async () => {} });
  return { client, rpc, lost, tools, tables: f.tables };
}
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2030-09-15T12:00:00Z")); });
afterEach(() => vi.useRealTimers());

describe("one service, many tables or people", () => {
  it("picks the smallest table that fits and joins the fewest when none does", () => {
    const tables = [table(1, 6), table(2, 2), table(3, 4), table(4, 4)];
    expect(chooseTables(tables, 3, false)?.map(t => t.name)).toEqual(["Mesa 03"]);
    expect(chooseTables(tables, 8, false)).toBeNull();
    expect(chooseTables(tables, 8, true)?.map(t => t.name)).toEqual(["Mesa 01", "Mesa 02"]);
    expect(chooseTables(tables, 17, true)).toBeNull();
    expect([largestParty(tables, false), largestParty(tables, true)]).toEqual([6, 16]);
  });
  it("numbers new tables after the existing ones and describes the sizes", () => {
    expect(tableNames("Mesa", 2, ["Mesa 01", "mesa 7", "Varanda 20"])).toEqual(["Mesa 08", "Mesa 09"]);
    expect(sizesLabel([table(1, 2), table(2, 2), table(3, 4)])).toBe("2 de 2, 1 de 4 lugares");
  });
  it("lets the house answer for its tables, and people only when anyone can attend", () => {
    const people = [person("Ana"), person("Bia")], pooled = people.map(p => ({ ...p, pooled: true }));
    expect(bookablePool("m1", null, [table(1, 4), table(2, 4)])).toHaveLength(2);
    expect(bookablePool("Ana", null, people).map(p => p.id)).toEqual(["Ana"]);
    expect(bookablePool("Ana", null, pooled)).toHaveLength(2);
    expect(bookablePool(null, null, [...people, table(1, 4)])).toEqual([]);
    expect(poolChoices([...people, table(1, 4), table(2, 4)], false).map(c => c.label)).toEqual(["Ana · Corte", "Bia · Corte", "Qualquer mesa livre · Reserva de mesa"]);
  });
  it("offers a time while one table is free, counting joined tables as busy", async () => {
    const f = house([table(1, 4), table(2, 4), table(3, 4)], [busy("m1", "20:00", 90, { joined_resources: ["m2"] })]);
    const slots = await poolAppointments(f.client, "org", ["m1", "m2", "m3"], at("20:00"), { party: 4, limit: 1 });
    expect(slots[0]).toMatchObject({ starts_at: at("20:00").toISOString(), resource_id: "m3" });
    f.tables.customer_agenda_bookings.push(busy("m3", "20:00"));
    expect((await poolAppointments(f.client, "org", ["m1", "m2", "m3"], at("20:00"), { party: 4, limit: 1 }))[0].starts_at).toBe(at("21:30").toISOString());
  });
  it("tries the next table when another customer wins the first", async () => {
    const f = house([table(1, 4), table(2, 4)]);
    f.lost.add("m1");
    const saved = await reserveFromPool(f.client, { organizationId: "org", resources: [table(1, 4), table(2, 4)], leadId: "lead", start: at("20:00"), party: 4, key: "k" });
    expect(saved.data).toMatchObject({ resource_id: "m2" });
    const again = await reserveFromPool(f.client, { organizationId: "org", resources: [table(1, 4), table(2, 4)], leadId: "lead", start: at("20:00"), party: 4, key: "k" });
    expect(again.data?.id).toBe(saved.data?.id);
    expect(f.rpc).toHaveBeenCalledTimes(2);
  });
  it("shares the day between people", async () => {
    const people = [person("Ana"), person("Bia")];
    const f = house(people, [busy("Ana", "09:00", 30)]);
    expect((await poolAppointments(f.client, "org", ["Ana", "Bia"], at("15:00"), { limit: 1 }))[0].resource_id).toBe("Bia");
  });
  it("suggests times before and after the one that is taken", async () => {
    const ana = person("Ana", { duration_minutes: 60 }), f = house([ana], [busy("Ana", "17:00", 60)]);
    const near = await closeAppointments(f.client, "org", [ana], at("17:00"), 1, "America/Sao_Paulo");
    expect(near.map(s => s.starts_at)).toEqual([at("15:00"), at("15:30"), at("16:00")].map(d => d.toISOString()));
  });
  it("keeps the travel time and the notice asked from customers, not from the team", async () => {
    const tech = person("Téo", { duration_minutes: 60, buffer_minutes: 30, min_notice_minutes: 120 });
    const f = house([tech], [busy("Téo", "11:00", 60)]);
    const day = await poolAppointments(f.client, "org", ["Téo"], at("00:00"), { calendarDay: "2030-09-16" });
    const hours = day.map(s => new Date(s.starts_at).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }));
    expect(hours).toContain("09:30"); expect(hours).not.toContain("09:45"); expect(hours).not.toContain("12:15"); expect(hours).toContain("12:30");
    vi.setSystemTime(at("13:00"));
    const input = { organizationId: "org", resources: [tech], leadId: "lead", start: at("14:00"), party: 1 };
    expect(await reserveFromPool(f.client, { ...input, key: "a", customer: true })).toEqual({ data: null, error: "TOO_SOON" });
    expect((await reserveFromPool(f.client, { ...input, key: "b" })).error).toBeNull();
  });
  it("the WhatsApp agent asks only day, time and people for a 30-table house", async () => {
    const tables = Array.from({ length: 30 }, (_, i) => table(i + 1, i < 10 ? 2 : i < 25 ? 4 : 6));
    const f = house(tables, tables.slice(10, 24).map(t => busy(t.id, "20:00")), true);
    const s = await f.tools();
    expect(s.context).toContain("S1 = Reserva de mesa (90 min, 30 mesas, grupos de até 34 pessoas: pergunte o número de pessoas)");
    expect(s.context).not.toContain("Mesa 01");
    expect(await s.execute("agendar_horario", { inicio: "2030-09-16T20:00:00-03:00", pessoas: 4 })).toMatchObject({ ok: true, agendamento: { mesa: "Mesa 25" } });
    expect(await s.execute("ver_horarios", { pessoas: 50, data: "2030-09-16" })).toMatchObject({ ok: false, motivo: expect.stringContaining("Para mais de 34 pessoas") });
    expect(await s.execute("ver_horarios", { pessoas: 10, data: "2030-09-17" })).toMatchObject({ ok: true });
  });
  it("the agent takes whoever is free, or the person the customer names", async () => {
    const f = house([person("Ana"), person("Bia")], [busy("Ana", "10:00", 30)]);
    const s = await f.tools();
    expect(s.context).toContain("S1 = Corte (30 min) com P1 Ana, P2 Bia");
    f.lost.add("Ana");
    expect(await s.execute("agendar_horario", { inicio: "2030-09-16T10:00:00-03:00", profissional: "P1" })).toMatchObject({ ok: false, alternativas: expect.any(Array) });
    expect(await s.execute("agendar_horario", { inicio: "2030-09-16T10:00:00-03:00" })).toMatchObject({ ok: true, agendamento: { profissional: "Bia" } });
  });
});
