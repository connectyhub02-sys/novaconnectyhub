import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it, vi } from "vitest";
import { ownedKey } from "@/lib/admin/company-files";

vi.mock("server-only", () => ({}));
const db = new PGlite(), admin = randomUUID();
const byCompany = ["sales_catalog_checkout_capabilities", "wallet_alert_queue", "wallet_alert_state", "customer_agenda_requests", "lead_reset_jobs", "lead_commerce_offer_states", "account_billing_notice_outbox"];

beforeAll(async () => {
  await db.exec(`create role anon;create role authenticated;create role service_role;
    create table profiles(id uuid primary key,is_platform_admin boolean default false);
    create table organizations(id uuid primary key,name text,status text default 'trial',plan_code text default 'trial',owner_id uuid,billing_organization_id uuid references organizations(id),created_at timestamptz default now());
    create table organization_members(organization_id uuid references organizations(id) on delete cascade,user_id uuid,role text);
    create table billing_payments(id uuid primary key default gen_random_uuid(),organization_id uuid references organizations(id) on delete cascade,status text,provider text,provider_payment_id text,amount_brl numeric,paid_at timestamptz,payload jsonb default '{}');
    create table billing_payment_fulfillments(payment_id uuid references billing_payments(id));
    create table maintenance_audit_logs(actor_id uuid,event_type text,target_table text,target_id uuid,metadata jsonb);
    create table conversations(id uuid primary key default gen_random_uuid(),organization_id uuid references organizations(id) on delete cascade);
    create table sales_catalog_orders(id uuid primary key,organization_id uuid references organizations(id) on delete cascade);create table sales_catalog_order_items(organization_id uuid references organizations(id) on delete cascade,order_id uuid references sales_catalog_orders(id));
    create table whatsapp_webhook_events(organization_id uuid references organizations(id) on delete set null,body text);create table leads(id uuid primary key default gen_random_uuid(),organization_id uuid references organizations(id) on delete cascade);create table loose_rows(organization_id uuid);
    create table intelligence_events(organization_id uuid,source_type text,payload jsonb);create table site_visitors(user_id uuid,organization_id uuid);create table push_subscriptions(user_id uuid,organization_id uuid);
    create table billing_pix_authorizations(id uuid primary key default gen_random_uuid(),organization_id uuid references organizations(id),payment_id uuid references billing_payments(id),state text);
    create table billing_pix_events(authorization_id uuid references billing_pix_authorizations(id));
    create table billing_pix_payments(authorization_id uuid references billing_pix_authorizations(id));
    create table billing_card_attempts(organization_id uuid references organizations(id),state text);
    create table organization_subscriptions(organization_id uuid references organizations(id) on delete cascade,status text,current_period_end timestamptz,billing_provider text default 'admin_manual');
    create table whatsapp_instances(organization_id uuid references organizations(id) on delete cascade,status text);
    create table platform_customer_journey(user_id uuid);create table platform_customer_identities(user_id uuid);create table automation_policies(updated_by uuid);
    ${byCompany.map(name => `create table ${name}(organization_id uuid references organizations(id));`).join("")}`);
  await db.exec(readFileSync("supabase/migrations/0380_admin_definitive_delete.sql", "utf8"));
  await db.query("insert into profiles values($1,true)", [admin]);
});

async function customer(companies = 1) {
  const user = randomUUID(), orgs: string[] = [];
  await db.query("insert into profiles values($1,false)", [user]);
  for (let n = 0; n < companies; n++) {
    const org = randomUUID(); orgs.push(org);
    await db.query("insert into organizations(id,name,owner_id) values($1,$2,$3)", [org, `Empresa ${n}`, user]);
    await db.query("insert into organization_members values($1,$2,'owner')", [org, user]);
    for (const table of byCompany) await db.query(`insert into ${table} values($1)`, [org]);
  }
  await db.query("insert into platform_customer_journey values($1)", [user]);
  return { user, orgs };
}
const remove = async (user: string, companies = true, actor = admin) =>
  (await db.query<{ r: { companies: number } }>("select admin_delete_customer($1,$2,$3) r", [actor, user, companies])).rows[0].r;
const left = async (orgs: string[]) => (await db.query("select 1 from organizations where id=any($1)", [orgs])).rows.length;

it("removes every company of the owner, whatever holds them back", async () => {
  const { user, orgs } = await customer(3), other = await customer();
  await db.query("update organizations set billing_organization_id=$1 where id=$2", [orgs[0], orgs[1]]);
  expect(await remove(user)).toMatchObject({ companies: 3 });
  expect([await left(orgs), await left(other.orgs)]).toEqual([0, 1]);
  expect((await db.query("select 1 from platform_customer_journey where user_id=$1", [user])).rows).toHaveLength(0);
});

it("releases a charge only when its automatic Pix is over", async () => {
  const { user, orgs } = await customer();
  const { rows: [{ id }] } = await db.query<{ id: string }>("insert into billing_payments(organization_id,status,payload) values($1,'pending','{\"pix_creation_pending\":true}') returning id", [orgs[0]]);
  await expect(remove(user)).rejects.toThrow("cobrança em andamento");
  await db.query("insert into billing_pix_authorizations(organization_id,payment_id,state) values($1,$2,'ACTIVE')", [orgs[0], id]);
  await expect(remove(user)).rejects.toThrow("Pix automático em aberto");
  await db.query("update billing_pix_authorizations set state='CANCELLED'");
  expect(await remove(user)).toMatchObject({ companies: 1 });
});

it.each([
  ["insert into billing_payments(organization_id,status) values($1,'in_process')", "cobrança em andamento"],
  ["insert into organization_subscriptions values($1,'active',now()+interval '3 days','mercado_pago')", "cobra sozinha"],
  ["insert into whatsapp_instances values($1,'connected')", "WhatsApp conectado"],
  ["insert into organization_members values($1,gen_random_uuid(),'admin')", "outros usuários"],
  ["insert into billing_card_attempts values($1,'processing')", "cobrança em andamento"],
  ["insert into organizations(id,billing_organization_id) values(gen_random_uuid(),$1)", "paga por outra empresa"],
])("keeps the customer whole when it is still in use: %s", async (sql, message) => {
  const { user, orgs } = await customer(2);
  await db.query(sql, [orgs[0]]);
  await expect(remove(user)).rejects.toThrow(message);
  expect(await left(orgs)).toBe(2);
});

it("refuses administrators and anyone who is not one", async () => {
  const { user, orgs } = await customer();
  await expect(remove(admin)).rejects.toThrow("administradores");
  await expect(remove(user, true, randomUUID())).rejects.toThrow("administrativo");
  expect(await remove(user, false)).toMatchObject({ companies: 0 });
  expect(await left(orgs)).toBe(1);
});

it("leaves nothing of a paying customer but the receipt", async () => {
  const { user, orgs } = await customer();
  const { rows: [{ id }] } = await db.query<{ id: string }>("insert into billing_payments(organization_id,status,amount_brl) values($1,'approved',9.99) returning id", [orgs[0]]);
  await db.query("insert into billing_payment_fulfillments values($1)", [id]);
  await db.query("insert into organization_subscriptions values($1,'active',now()+interval '3 days')", [orgs[0]]);
  await db.query("insert into whatsapp_webhook_events values($1,'oi')", [orgs[0]]);
  await db.query("insert into loose_rows values($1)", [orgs[0]]);
  await db.query("insert into intelligence_events values(null,'platform_user_activity',jsonb_build_object('user_id',$1::text))", [user]);
  expect(await remove(user)).toMatchObject({ companies: 1, ids: orgs });
  for (const table of ["billing_payment_fulfillments", "whatsapp_webhook_events", "loose_rows", "intelligence_events"]) expect((await db.query(`select 1 from ${table}`)).rows, table).toHaveLength(0);
  const { rows: [log] } = await db.query<{ metadata: { payments: { amount_brl: number }[] } }>("select metadata from maintenance_audit_logs where target_id=$1", [orgs[0]]);
  expect(log.metadata.payments).toMatchObject([{ amount_brl: 9.99 }]);
});

it("keeps platform companies and hands them to the administrator", async () => {
  const { user, orgs } = await customer(2);
  await db.query("update organizations set plan_code='internal' where id=$1", [orgs[1]]);
  expect(await remove(user)).toMatchObject({ companies: 1 });
  expect((await db.query("select owner_id from organizations where id=$1", [orgs[1]])).rows).toEqual([{ owner_id: admin }]);
});

it("erases one archived company and never an active one", async () => {
  const { user, orgs } = await customer(2);
  const purge = (actor: string) => db.query("select admin_purge_archived_company($1,$2)", [actor, orgs[0]]);
  await expect(purge(admin)).rejects.toThrow("entre as excluídas");
  await db.query("update organizations set status='archived' where id=$1", [orgs[0]]);
  await expect(purge(user)).rejects.toThrow("administrativo");
  await purge(admin);
  expect([await left([orgs[0]]), await left([orgs[1]])]).toEqual([0, 1]);
});

it("finds a file by the owner's folder and never by its name", () => {
  const id = randomUUID(), owners = new Set([id]);
  expect(["organizations", "generated-media/gemini/audio", "meta/organic", "leads"].map((at) => ownedKey(`${at}/${id}/a.png`, owners))).toEqual([true, true, true, true]);
  expect([ownedKey(`leads/${randomUUID()}/${id}`, owners), ownedKey(`leads/x${id}/a.png`, owners)]).toEqual([false, false]);
});
