import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, it } from "vitest";

const db = new PGlite(), admin = randomUUID();
const byCompany = ["sales_catalog_checkout_capabilities", "wallet_alert_queue", "wallet_alert_state", "customer_agenda_requests", "lead_reset_jobs", "lead_commerce_offer_states", "account_billing_notice_outbox"];

beforeAll(async () => {
  await db.exec(`create role anon;create role authenticated;create role service_role;
    create table profiles(id uuid primary key,is_platform_admin boolean default false);
    create table organizations(id uuid primary key,name text,status text default 'trial',owner_id uuid,billing_organization_id uuid references organizations(id),created_at timestamptz default now());
    create table organization_members(organization_id uuid references organizations(id) on delete cascade,user_id uuid,role text);
    create table billing_payments(id uuid primary key default gen_random_uuid(),organization_id uuid references organizations(id) on delete cascade,status text,payload jsonb default '{}');
    create table billing_pix_authorizations(id uuid primary key default gen_random_uuid(),organization_id uuid references organizations(id),payment_id uuid references billing_payments(id),state text);
    create table billing_pix_events(authorization_id uuid references billing_pix_authorizations(id));
    create table billing_pix_payments(authorization_id uuid references billing_pix_authorizations(id));
    create table billing_card_attempts(organization_id uuid references organizations(id),state text);
    create table organization_subscriptions(organization_id uuid references organizations(id) on delete cascade,status text,current_period_end timestamptz);
    create table whatsapp_instances(organization_id uuid references organizations(id) on delete cascade,status text);
    create table platform_customer_journey(user_id uuid);create table platform_customer_identities(user_id uuid);create table automation_policies(updated_by uuid);
    ${byCompany.map(name => `create table ${name}(organization_id uuid references organizations(id));`).join("")}`);
  await db.exec(readFileSync("supabase/migrations/0379_admin_delete_customer.sql", "utf8"));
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
  ["insert into billing_payments(organization_id,status) values($1,'approved')", "já fez pagamentos"],
  ["insert into organization_subscriptions values($1,'active',now()+interval '3 days')", "plano ativo"],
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
