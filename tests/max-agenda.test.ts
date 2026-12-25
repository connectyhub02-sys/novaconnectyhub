import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/operation-units", () => ({ listOperationUnits: async () => [{ id: "hq" }] }));
import { parseMaxAgendaOrder, syncMaxAgenda } from "@/lib/max-agenda";
import { decide } from "@/lib/max-panel/policy";

const now = Date.parse("2026-12-25T18:00:00Z");
it("accepts only commitments that make sense and never one in the past", () => {
  expect(parseMaxAgendaOrder({ action: "add", kind: "remind", at: "2026-12-26T09:00:00-03:00", goal: "Pagar o contador", repeat: "weekly", contact: "x" }, now))
    .toEqual({ action: "add", item_id: null, payload: { at: Date.parse("2026-12-26T12:00:00Z"), kind: "remind", goal: "Pagar o contador", repeat: "weekly" } });
  for (const bad of [{ action: "add", kind: "remind", at: "2026-12-25T10:00:00-03:00", goal: "ontem" }, { action: "add", kind: "call", at: "2026-12-26T09:00:00-03:00", goal: "sem pessoa" },
    { action: "add", kind: "call", at: "2026-12-26T09:00:00-03:00", goal: "repetida", contact: "Ana", repeat: "daily" }, { action: "cancel" }, { action: "apagar", id: "A1" }]) expect(typeof parseMaxAgendaOrder(bad, now)).toBe("string");
});
it("stores what the computer sent, closes what was applied and returns requests and appointments", async () => {
  const calls: [string, string, unknown][] = [];
  const client = { from: (table: string) => {
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "gt", "lt", "order", "limit"]) chain[m] = () => chain;
    for (const m of ["upsert", "update"]) chain[m] = (v: unknown) => { calls.push([table, m, v]); return chain; };
    chain.then = (ok: (v: unknown) => void) => ok({ error: null, data: table === "max_agenda_orders" ? [{ id: "o", action: "cancel", item_id: "A1", payload: {} }]
      : table === "customer_agenda_bookings" ? [{ id: "b", starts_at: "2026-12-26T12:00:00Z", ends_at: "2026-12-26T13:00:00Z", confirmed_at: null, google_meet_url: null, lead: { display_name: "Ana" }, resource: { name: "Sala", service_name: "Demonstração" } }] : null });
    return chain;
  } };
  const result = await syncMaxAgenda(client as never, { items: [{ id: "A1", at: now, kind: "remind", goal: "x", status: "pending" }, { id: "A2", at: "ruim", kind: "remind" }, { id: "A3", at: now, kind: "comprar" }],
    applied: [{ id: "00000000-0000-4000-8000-000000000001", ok: false, error: "Já passou" }] }, "device");
  expect(result.orders).toHaveLength(1);
  expect(result.bookings).toEqual([{ id: "b", at: Date.parse("2026-12-26T12:00:00Z"), with: "Ana", what: "Demonstração", confirmed: false, meet: null }]);
  expect(calls[0][2]).toHaveLength(1);
  expect(calls[1][2]).toMatchObject({ state: "refused", error: "Já passou" });
});
it("is free for Max, since it only changes his own agenda", () => expect(decide("/api/admin/max-agenda", "POST", "cancel", { action: "cancel" })).toMatchObject({}));
