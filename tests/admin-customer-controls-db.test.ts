import { afterAll, beforeAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { commercialDb } from "./helpers/commercial-db";

let db: PGlite;
const admin = randomUUID();
const one = async <T,>(sql: string, args: unknown[] = []) => (await db.query<T>(sql, args)).rows[0];

beforeAll(async () => {
  db = await commercialDb();
  await db.exec(`alter table profiles add column if not exists is_platform_admin boolean default false;
    alter type credit_transaction_type add value if not exists 'adjustment';
    alter table organizations add column if not exists billing_organization_id uuid;
    alter table organization_subscriptions add column if not exists subscription_kind text not null default 'plan';
    alter table credit_wallets add column if not exists reserved_credits numeric default 0, add column if not exists lifetime_used_credits numeric default 0, add column if not exists status text default 'active';
    create table if not exists maintenance_audit_logs(actor_id uuid,event_type text,target_table text,target_id uuid,metadata jsonb);
    create table if not exists organization_billing_limits(organization_id uuid primary key,monthly_credit_limit numeric,metadata jsonb default '{}',updated_at timestamptz);
    create table if not exists credit_topup_policies(organization_id uuid primary key,enabled boolean,threshold_credits numeric);
    insert into billing_plans(plan_code,name,status,included_credits) values('trial','Teste','active',1000) on conflict do nothing;`);
  await db.query("insert into profiles(id,is_platform_admin) values($1,true)", [admin]);
  const contracts = readFileSync("supabase/migrations/0203_admin_contract_controls.sql", "utf8");
  await db.exec(contracts.slice(0, contracts.indexOf("revoke all on function public.resolve_organization_contract_access")));
  // Accounts that already carry the trial ceiling when the migration runs.
  for (const [id, plan] of [["00000000-0000-0000-0000-000000000001", "scale"], ["00000000-0000-0000-0000-000000000002", "trial"], ["00000000-0000-0000-0000-000000000003", "pro"]]) {
    await db.query("insert into organizations(id,plan_code,status) values($1,$2,'active')", [id, plan]);
    await db.query("insert into organization_billing_limits(organization_id,monthly_credit_limit) values($1,1000)", [id]);
  }
  await db.query("insert into maintenance_audit_logs(event_type,target_id) values('billing.customer_control.update_limits','00000000-0000-0000-0000-000000000003')");
  await db.exec(readFileSync("supabase/migrations/0350_admin_customer_controls.sql", "utf8"));
}, 60000);
afterAll(async () => { await db?.close(); });

async function account(plan = "scale", status = "active", balance = 500.25, reserved = 0) {
  const id = randomUUID();
  await db.query("insert into organizations(id,name,plan_code,status) values($1,'Cliente',$2,$3)", [id, plan, status]);
  await db.query("insert into credit_wallets(organization_id,balance_credits,reserved_credits,status) values($1,$2,$3,$4)", [id, balance, reserved, status === "suspended" ? "blocked" : "active"]);
  return id;
}
const remove = async (org: string, amount: number | null, request = randomUUID(), actor = admin) =>
  (await one<{ r: Record<string, unknown> }>("select admin_remove_credits($1,$2,$3,$4,'Ajuste comercial') r", [org, actor, amount, request])).r;
const access = async (org: string, block: boolean) =>
  (await one<{ r: Record<string, unknown> }>("select admin_set_customer_access($1,$2,$3,'Teste') r", [org, admin, block])).r;
const wallet = (org: string) => one<{ balance_credits: string; lifetime_used_credits: string; status: string }>("select balance_credits,lifetime_used_credits,status from credit_wallets where organization_id=$1", [org]);

it.each([["scale", "active"], ["scale", "suspended"], ["scale", "past_due"], ["trial", "trial"], ["trial", "trial_expired"], ["internal", "active"], ["trial", "archived"]])("removes the whole balance from a %s/%s account without counting it as usage", async (plan, status) => {
  const org = await account(plan, status);
  expect(await remove(org, null)).toMatchObject({ amountCredits: 500.25, balanceAfterCredits: 0 });
  const after = await wallet(org);
  expect([Number(after.balance_credits), Number(after.lifetime_used_credits)]).toEqual([0, 0]);
  expect(await one("select transaction_type::text t,amount_credits::float a from credit_transactions where organization_id=$1", [org])).toEqual({ t: "adjustment", a: -500.25 });
});

it("removes once per request, protects reservations and refuses invalid operations", async () => {
  const org = await account("scale", "suspended", 100, 30), request = randomUUID();
  await remove(org, 20, request);
  expect(await remove(org, 20, request)).toMatchObject({ replayed: true });
  expect(Number((await wallet(org)).balance_credits)).toBe(80);
  await expect(remove(org, 51)).rejects.toThrow("INSUFFICIENT_CREDITS");
  for (const invalid of [0, -5]) await expect(remove(org, invalid)).rejects.toThrow("INVALID_REMOVAL");
  await expect(remove(org, 1, randomUUID(), randomUUID())).rejects.toThrow("ADMIN_REQUIRED");
  expect(await remove(org, null)).toMatchObject({ amountCredits: 50, balanceAfterCredits: 30 });
  await expect(remove(org, null)).rejects.toThrow("NO_CREDITS");
});

it("uses the payer wallet and never triggers an automatic card charge", async () => {
  const payer = await account(), child = randomUUID();
  await db.query("insert into organizations(id,plan_code,status,billing_organization_id) values($1,'trial','trial',$2)", [child, payer]);
  await db.query("insert into credit_topup_policies values($1,true,200)", [payer]);
  await expect(remove(child, null)).rejects.toThrow("AUTOMATIC_TOPUP_ACTIVE");
  await remove(child, 100);
  expect(Number((await wallet(payer)).balance_credits)).toBe(400.25);
  await db.query("update credit_topup_policies set enabled=false where organization_id=$1", [payer]);
  expect(await remove(child, null)).toMatchObject({ balanceAfterCredits: 0 });
});

it("blocks and restores the plan without touching product purchases, and reports an expired plan honestly", async () => {
  const org = await account();
  const plan = randomUUID(), product = randomUUID();
  await db.query("insert into organization_subscriptions(id,organization_id,plan_code,status,current_period_end) values($1,$2,'scale','past_due',now()-interval '60 days')", [plan, org]);
  await db.exec("drop index idx_organization_subscriptions_active");
  await db.query("insert into organization_subscriptions(id,organization_id,plan_code,status,subscription_kind) values($1,$2,'product_x','incomplete','product')", [product, org]);
  expect(await access(org, true)).toMatchObject({ status: "suspended", accessAllowed: false });
  expect((await wallet(org)).status).toBe("blocked");
  await expect(access(org, true)).rejects.toThrow("ALREADY_BLOCKED");
  expect(await access(org, false)).toMatchObject({ status: "active", accessAllowed: false, accessReason: "paid_expired" });
  expect(await one("select status from organization_subscriptions where id=$1", [plan])).toEqual({ status: "past_due" });
  expect(await one("select status from organization_subscriptions where id=$1", [product])).toEqual({ status: "incomplete" });
  expect((await wallet(org)).status).toBe("active");
  await expect(access(org, false)).rejects.toThrow("NOT_BLOCKED");
  await db.query("update organization_subscriptions set status='active',current_period_end=now()+interval '20 days' where id=$1", [plan]);
  await access(org, true);
  expect(await access(org, false)).toMatchObject({ accessAllowed: true });
});

it("refuses to block internal or archived accounts", async () => {
  await expect(access(await account("internal"), true)).rejects.toThrow("INTERNAL_ACCOUNT");
  await expect(access(await account("trial", "archived"), false)).rejects.toThrow("ACCOUNT_ARCHIVED");
});

it("drops the trial ceiling on paid accounts only, keeping limits set by an administrator", async () => {
  const limit = async (id: string) => (await one<{ m: number | null }>("select monthly_credit_limit::float m from organization_billing_limits where organization_id=$1", [id])).m;
  expect(await Promise.all([1, 2, 3].map(n => limit(`00000000-0000-0000-0000-00000000000${n}`)))).toEqual([null, 1000, 1000]);
  for (const [source, expected] of [["trial_credit_catalog", null], ["admin_customer_control", 1000]] as const) {
    const org = await account("trial", "trial");
    await db.query("insert into organization_billing_limits(organization_id,monthly_credit_limit,metadata) values($1,1000,$2)", [org, JSON.stringify({ source })]);
    await db.query("update organizations set plan_code='pro' where id=$1", [org]);
    expect(await limit(org)).toBe(expected);
  }
});
