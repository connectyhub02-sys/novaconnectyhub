import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { attendantMember, sectorHref, sectorRobots, type OfficeActivity } from "@/lib/client-os/sector-robots";
import { panelNavigation } from "@/lib/ui/panel-navigation";

const client = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: client }));
import { GET } from "@/app/api/public/universe/route";

const one = "00000000-0000-4000-8000-000000000001", two = "00000000-0000-4000-8000-000000000002", luna = "00000000-0000-4000-8000-00000000000a";
let pg: PGlite;
const read = async (org: string) => (await pg.query<{ a: OfficeActivity }>("select office_activity($1) a", [org])).rows[0].a;
const robot = async (org: string, sector: string) => sectorRobots(await read(org), "client", true).find(m => m.sector === sector)!;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create role service_role;
    create table organizations(id uuid primary key, plan_code text);
    create table agent_runs(organization_id uuid, agent_id uuid, run_status text, started_at timestamptz, finished_at timestamptz);
    create table sales_catalog_skus(organization_id uuid);
    create table sales_catalog_orders(id uuid default gen_random_uuid(), organization_id uuid, created_at timestamptz default now(), payment_status text default 'pending');
    create table social_connections(organization_id uuid, status text);
    create table social_deliveries(organization_id uuid, status text, updated_at timestamptz default now());
    create table social_posts(organization_id uuid, state text, scheduled_for timestamptz);
    create table ai_requests(organization_id uuid, idempotency_key text, status text, created_at timestamptz default now());
    create table integration_assets(organization_id uuid, asset_type text);
    create table meta_creative_jobs(organization_id uuid, status text, updated_at timestamptz default now());
    create table meta_trend_jobs(organization_id uuid, status text, updated_at timestamptz default now());
    create table meta_campaign_executions(organization_id uuid, updated_at timestamptz default now());
    create table meta_ad_alerts(organization_id uuid, resolved_at timestamptz, read_at timestamptz);
    create table meta_ad_campaign_records(organization_id uuid, published_at timestamptz, end_at timestamptz);
    create table automation_policies(organization_id uuid, follow_up_enabled boolean default false, returns_enabled boolean default false);
    create table platform_automation_flows(status text);
    create table automation_dispatches(organization_id uuid, status text, updated_at timestamptz default now(), sent_at timestamptz);
    create table voice_generations(organization_id uuid, status text, created_at timestamptz default now());
    create table intelligence_requests(organization_id uuid, status text, created_at timestamptz default now());
    insert into organizations values('${one}','pro'),('${two}','pro');`);
  await pg.exec(readFileSync("supabase/migrations/0338_living_office.sql", "utf8"));
}, 30000);
afterAll(() => pg.close());

it("asks a new company to set up each sector and never shows work that does not exist", async () => {
  const team = sectorRobots(await read(one), "client", false);
  expect(team.map(m => [m.sector, m.mode])).toEqual([["support", "setup"], ["sales", "setup"], ["social", "setup"], ["ads", "setup"], ["automation", "setup"], ["tools", "idle"]]);
  expect(team.some(m => m.working)).toBe(false);
});
it("turns real records into work, keeps other companies apart and rests when the job ends", async () => {
  await pg.exec(`insert into sales_catalog_skus values('${one}'); insert into sales_catalog_orders(organization_id,payment_status) values('${one}','confirmed'),('${two}','pending');
    insert into social_connections values('${one}','connected'); insert into integration_assets values('${one}','meta_ad_account');
    insert into automation_policies values('${one}',true,false); insert into automation_dispatches values('${one}','sent',now(),now()),('${one}','pending',now()-interval '9 days',null);
    insert into agent_runs values('${one}','${luna}','completed',now(),now()),('${one}','${luna}','failed',now(),now())`);
  expect(await robot(one, "sales")).toMatchObject({ working: true, mode: "working", today: "1 pedido hoje, 1 pago" });
  expect(await robot(one, "automation")).toMatchObject({ working: true, today: "1 mensagem enviada hoje, 1 na fila" });
  expect(await robot(one, "social")).toMatchObject({ working: false, mode: "idle" });
  expect(await robot(one, "ads")).toMatchObject({ mode: "idle", state: "Livre, pronto para trabalhar" });
  expect((await read(one)).agents[luna]).toEqual({ today: 1, busy: true });
  expect((await read(two)).agents).toEqual({});
  expect((await read(two)).sales.today).toBe(1);
  await pg.exec("update sales_catalog_orders set created_at=now()-interval '10 minutes'; update automation_dispatches set sent_at=now()-interval '10 minutes', updated_at=now()-interval '10 minutes' where status='sent'");
  expect((await robot(one, "sales")).mode).toBe("idle");
  expect((await robot(one, "automation")).mode).toBe("idle");
});
it("warns about what is stopped and shows art being created", async () => {
  await pg.exec(`update social_connections set status='reconnect'; insert into meta_ad_alerts values('${one}',null,null)`);
  expect(await robot(one, "social")).toMatchObject({ mode: "attention", state: "Uma rede precisa ser reconectada" });
  expect(await robot(one, "ads")).toMatchObject({ mode: "attention", state: "1 aviso para conferir" });
  await pg.exec(`insert into ai_requests values('${one}','studio:1','processing')`);
  expect(await robot(one, "social")).toMatchObject({ mode: "working", state: "Criando uma arte" });
});
it("keeps the reading for the server only", async () => {
  for (const sql of [`select office_activity('${one}')`, "select * from universe_sites"]) {
    await expect(pg.transaction(async tx => { await tx.exec("set local role authenticated"); await tx.query(sql); })).rejects.toThrow(/permission denied/);
  }
});
it("shows an attendant working only with a live conversation and links every sector to its page", () => {
  const luna = { id: "a", name: "Luna", sector: "support", human: true, state: "Pausado", working: false };
  const busy = { agents: { a: { today: 12, busy: true } } } as unknown as OfficeActivity;
  expect(attendantMember(luna, busy, true, "client")).toMatchObject({ mode: "working", state: "Respondendo um cliente", today: "12 respostas hoje" });
  expect(attendantMember(luna, busy, false, "client")).toMatchObject({ mode: "attention", working: false, state: "Pausado" });
  expect(attendantMember(luna, null, true, "client")).toMatchObject({ mode: "idle", state: "Livre, pronto para atender" });
  expect(sectorRobots(null, "client", true).every(m => m.mode === "idle" && !m.working && !m.today)).toBe(true);
  for (const id of ["support", "sales", "social", "ads", "automation", "tools"] as const) {
    expect(panelNavigation[sectorHref(id, "client")]).toBeTruthy();
    expect(sectorHref(id, "admin")).toMatch(/^\/admin\//);
  }
});
it("publishes only public landmarks, readable by the panel and the installed app", async () => {
  const query = { select: vi.fn(() => query), eq: vi.fn(() => query), order: vi.fn(() => query),
    limit: vi.fn(async () => ({ data: [{ key: "acme", name: "Acme", activity: "Casa", color: "#112233", lot_x: "10", lot_z: "-20" }, { key: "hora", name: "Hora", activity: "", color: "#112233", lot_x: null, lot_z: null }], error: null as unknown })) };
  client.mockReturnValue({ from: () => query });
  const response = await GET();
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect((await response.json()).sites.map((s: { lot: unknown }) => s.lot)).toEqual([[10, -20], null]);
  expect(query.eq).toHaveBeenCalledWith("published", true);
  query.limit.mockResolvedValue({ data: [], error: { message: "x" } });
  expect((await GET()).status).toBe(503);
});
