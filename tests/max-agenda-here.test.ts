import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/operation-units", () => ({ listOperationUnits: async () => [{ id: "hq" }] }));
import { changeMaxAgenda, syncMaxAgenda } from "@/lib/max-agenda";
import { maxNews } from "@/lib/max-news";
import { memoryClient } from "./helpers-memory-client";

const device = "pc", at = Date.parse("2027-01-05T12:00:00Z"), later = Date.parse("2027-01-06T12:00:00Z");
let db: ReturnType<typeof memoryClient>;
const items = () => db.tables.max_agenda_items;
beforeEach(() => { db = memoryClient({ max_internal_identity: [{ id: device, agenda_here: false }] }); });
const mine = (over: object = {}) => ({ id: "A1", rev: 0, at, kind: "remind", goal: "Pagar o contador", status: "pending", ...over });

describe("a agenda mora na ConnectyHub", () => {
  it("um Max antigo continua funcionando como antes", async () => {
    await changeMaxAgenda(db.client, device, { action: "cancel", item_id: "A1", payload: {} }, "dono");
    expect(db.tables.max_agenda_orders).toHaveLength(1);
    expect(await syncMaxAgenda(db.client, { items: [] }, device)).not.toHaveProperty("agenda");
    expect(db.tables.max_internal_identity[0].agenda_here).toBe(false);
  });
  it("guarda o que o Max criou, uma vez só, e o que a tela criou aparece para ele", async () => {
    await syncMaxAgenda(db.client, { changes: [mine()] }, device); await syncMaxAgenda(db.client, { changes: [mine()] }, device);
    expect(items()).toHaveLength(1);
    expect(await changeMaxAgenda(db.client, device, { action: "add", item_id: null, payload: { at: later, kind: "remind", goal: "Da tela", repeat: "none" } }, "dono")).toMatchObject({ applied: true });
    const r = await syncMaxAgenda(db.client, { changes: [] }, device);
    expect(r.agenda).toEqual(expect.arrayContaining([expect.objectContaining({ id: "A1", at }), expect.objectContaining({ goal: "Da tela", at: later, status: "pending" })]));
    expect(db.tables.max_agenda_orders ?? []).toHaveLength(0);
  });
  it("quando os dois mudam ao mesmo tempo, vale a ConnectyHub", async () => {
    await syncMaxAgenda(db.client, { changes: [mine()] }, device);
    await changeMaxAgenda(db.client, device, { action: "reschedule", item_id: "A1", payload: { at: later } }, "dono");
    await syncMaxAgenda(db.client, { changes: [mine({ rev: 1, status: "done" })] }, device);
    expect(items()[0]).toMatchObject({ status: "pending", rev: 2, at: new Date(later).toISOString() });
    await syncMaxAgenda(db.client, { changes: [mine({ rev: 2, at: later, status: "done", result: "Avisado" })] }, device);
    expect(items()[0]).toMatchObject({ status: "done", rev: 3, result: "Avisado" });
    await expect(changeMaxAgenda(db.client, device, { action: "cancel", item_id: "A1", payload: {} }, "dono")).rejects.toThrow("já terminou");
  });
  it("não deixa marcar duas ligações no mesmo minuto", async () => {
    await syncMaxAgenda(db.client, { changes: [mine({ kind: "call", contact: "5547999990000" })] }, device);
    const call = (when: number) => changeMaxAgenda(db.client, device, { action: "add", item_id: null, payload: { at: when, kind: "call", goal: "Outra", contact: "Ana" } }, "dono");
    await expect(call(at + 20_000)).rejects.toThrow("outro");
    const { id } = await call(later);
    await expect(changeMaxAgenda(db.client, device, { action: "reschedule", item_id: id, payload: { at } }, "dono")).rejects.toThrow("outro");
    expect(await changeMaxAgenda(db.client, device, { action: "reschedule", item_id: "A1", payload: { at: at + 1000 } }, "dono")).toMatchObject({ applied: true });
  });
  it("a situação da rotina vem sempre do Max", async () => {
    const routine = (status: string) => ({ id: "R1", at, kind: "routine", goal: "Presença", repeat: "3x por semana", status });
    await syncMaxAgenda(db.client, { changes: [routine("pending")] }, device); await syncMaxAgenda(db.client, { changes: [routine("paused")] }, device);
    expect(items()).toHaveLength(1); expect(items()[0]).toMatchObject({ status: "paused" });
  });
  it("rotina continua sendo pedida ao Max", async () => {
    await syncMaxAgenda(db.client, { changes: [] }, device);
    expect(await changeMaxAgenda(db.client, device, { action: "run", item_id: "R1", payload: {} }, "dono")).toMatchObject({ applied: false });
  });
  it("o banco aceita as novas tabelas e mantém os compromissos que já existem", async () => {
    const pg = new PGlite(), id = "11111111-1111-4111-8111-111111111111";
    await pg.exec(`create role anon;create role authenticated;create role service_role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean);create table profiles(id uuid primary key);create table max_internal_identity(id uuid primary key);insert into profiles values('${id}');insert into max_internal_identity values('${id}')`);
    await pg.exec(readFileSync("supabase/migrations/0358_max_agenda.sql", "utf8"));
    await pg.exec(`insert into max_agenda_items(device,id,at,kind,status) values('${id}','A1',now(),'remind','pending')`);
    await pg.exec(readFileSync("supabase/migrations/0374_max_files_and_agenda.sql", "utf8"));
    expect((await pg.query("select id,rev from max_agenda_items")).rows).toEqual([{ id: "A1", rev: 1 }]);
    expect((await pg.query("select public from storage.buckets")).rows).toEqual([{ public: false }]);
    // The real table is writable one column at a time, so the new mark needs its own permission.
    await pg.exec(readFileSync("supabase/migrations/0375_max_agenda_mark_grant.sql", "utf8"));
    expect((await pg.query("select has_column_privilege('service_role','max_internal_identity','agenda_here','UPDATE') as ok")).rows).toEqual([{ ok: true }]);
    const file = (size: number) => pg.query("insert into max_files(device,actor,name,type,size,token_hash) values($1,$1,'a.png','image/png',$2,$3)", [id, size, "a".repeat(64)]);
    await file(10); await expect(file(20)).rejects.toThrow(); await expect(file(200 * 1024 * 1024)).rejects.toThrow();
    await pg.close();
  }, 60000);
});

describe("o que acabou de acontecer", () => {
  const now = Date.parse("2026-12-28T15:00:00Z"), iso = (ms: number) => new Date(now + ms).toISOString(), min = 60_000;
  const call = (id: string, start: number, seconds: number | null, over: object = {}) => ({ id, organization_id: "hq", kind: "incoming", result: "Conversa atendida", seconds, created_at: iso(start), lead: { display_name: "Ana" }, ...over });
  const world = (over: object) => memoryClient({ meta_whatsapp_template_reviews: [], voice_sdr_events: [], voice_call_recordings: [], ...over }).client;
  it("conta aprovação, reprovação e fim de ligação, só da ConnectyHub", async () => {
    const t = (id: string, status: string, org = "hq") => ({ id, organization_id: org, name: `m_${id}`, status, reason: status === "REJECTED" ? "Texto enganoso" : null, updated_at: iso(-min) });
    const news = await maxNews(world({ meta_whatsapp_template_reviews: [t("1", "APPROVED"), t("2", "REJECTED"), t("3", "PENDING"), t("4", "APPROVED", "cliente")],
      voice_sdr_events: [call("c", -10 * min, 120), call("viva", -min, null)], voice_call_recordings: [{ id: "c", organization_id: "hq", status: "ready", summary: "Quer o plano Pro." }] }), ["hq"], now - 30 * min, now);
    expect(news.map(n => n.id)).toEqual(["call:c", "template:1:APPROVED", "template:2:REJECTED"]);
    expect(news[0].text).toContain("com Ana: Conversa atendida, 2 minutos. Foi o contato que ligou. Resumo: Quer o plano Pro."); expect(news[2].text).toContain("Motivo: Texto enganoso.");
  });
  it("nada do que houve com o Max desligado fica acumulado", async () => {
    const client = world({ voice_sdr_events: [call("antiga", -5 * 60 * min, 60)], meta_whatsapp_template_reviews: [{ id: "1", organization_id: "hq", name: "m", status: "APPROVED", updated_at: iso(-20 * min) }] });
    expect(await maxNews(client, ["hq"], now - min, now)).toEqual([]);
    expect(await maxNews(client, ["hq"], 0, now)).toHaveLength(1);
  });
  it("espera um pouco pelo resumo, mas não para sempre", async () => {
    const pending = (start: number) => world({ voice_sdr_events: [call("c", start, 60)], voice_call_recordings: [{ id: "c", organization_id: "hq", status: "pending", summary: null }] });
    expect(await maxNews(pending(-2 * min), ["hq"], now - 60 * min, now)).toEqual([]);
    expect((await maxNews(pending(-10 * min), ["hq"], now - 60 * min, now))[0].text).not.toContain("Resumo");
  });
});
