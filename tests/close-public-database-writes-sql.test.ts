import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/0394_close_public_database_writes.sql", "utf8");
const admin = "00000000-0000-4000-8000-00000000000a", client = "00000000-0000-4000-8000-00000000000c";
const own = "00000000-0000-4000-8000-0000000000c1", other = "00000000-0000-4000-8000-0000000000b1";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
    grant usage on schema public, auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table profiles(id uuid primary key, is_platform_admin boolean);
    create table organizations(id uuid primary key, owner_id uuid, plan_code text);
    create table organization_members(organization_id uuid, user_id uuid, role text);
    create function is_platform_admin(u uuid default auth.uid()) returns boolean language sql stable security definer as $$ select exists(select 1 from profiles where id=u and is_platform_admin) $$;
    create function grant_credit_wallet(o uuid) returns int language sql security definer as $$ select 1 $$;
    create function my_workspace_contract_access() returns int language sql security definer as $$ select 1 $$;
    alter table organizations enable row level security; alter table organization_members enable row level security;
    create policy r on organizations using (is_platform_admin() or owner_id=auth.uid()) with check (is_platform_admin() or owner_id=auth.uid());
    create policy m on organization_members using (is_platform_admin() or user_id=auth.uid());
    create policy mi on organization_members for insert with check (user_id=auth.uid() and role='owner');
    insert into profiles values('${admin}',true),('${client}',false);
    insert into organizations values('${own}','${client}','trial'),('${other}','${admin}','pro');`);
  await db.exec(sql);
  await db.exec(sql); // safe to run twice
  await db.exec("create function later_function() returns int language sql security definer as $$ select 1 $$");
});
afterAll(() => db.close());

async function as(role: string, uid: string, query: string) {
  await db.exec("begin");
  try { await db.query("select set_config('test.uid',$1,true)", [uid]); await db.exec(`set local role ${role}`); return await db.query(query); }
  finally { await db.exec("rollback"); }
}

it("keeps a signed-in client reading only its own company", async () => {
  expect((await as("authenticated", client, "select id from organizations")).rows).toEqual([{ id: own }]);
  await expect(as("authenticated", client, "select my_workspace_contract_access()")).resolves.toBeTruthy();
});
it("stops a client from joining another company or changing its plan", async () => {
  await expect(as("authenticated", client, `insert into organization_members values('${other}','${client}','owner')`)).rejects.toThrow(/row-level security/);
  expect((await as("authenticated", client, `update organizations set plan_code='enterprise' where id='${own}' returning id`)).rows).toEqual([]);
  expect((await as("authenticated", client, `delete from organizations where id='${own}' returning id`)).rows).toEqual([]);
});
it("closes money functions to the public key, including functions created later", async () => {
  for (const [role, uid] of [["anon", ""], ["authenticated", client]]) for (const call of [`grant_credit_wallet('${own}')`, "later_function()"])
    await expect(as(role, uid, `select ${call}`)).rejects.toThrow(/permission denied/);
  await expect(as("anon", "", "select my_workspace_contract_access()")).rejects.toThrow(/permission denied/);
  await expect(as("anon", "", `insert into organizations values(gen_random_uuid(),null,'x')`)).rejects.toThrow(/permission denied/);
});
it("keeps the server and the administrator working", async () => {
  await expect(as("service_role", "", `select grant_credit_wallet('${own}'), later_function()`)).resolves.toBeTruthy();
  expect((await as("authenticated", admin, `update organizations set plan_code='pro' where id='${own}' returning id`)).rows).toHaveLength(1);
});
