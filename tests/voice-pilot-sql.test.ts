import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";

it("isolamento do laboratório, duplicidades e reimportação do Google", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create table organizations(id uuid primary key,slug text,plan_code text,status text);
 create table auth.users(id uuid primary key);
 create table whatsapp_instances(id uuid primary key);
 create table leads(id uuid primary key default gen_random_uuid(),organization_id uuid,phone_number text,metadata jsonb,display_name text,channel text,source text);`);
    await db.exec(
      readFileSync("supabase/migrations/0341_voice_pilot.sql", "utf8"),
    );
    const org = randomUUID(),
      user = randomUUID(),
      other = randomUUID();
    await db.query(
      "insert into organizations values ($1,'connectyhub-platform-whatsapp','internal','active'),($2,'cliente','pro','active')",
      [org, other],
    );
    await db.query("insert into auth.users values ($1)", [user]);
    await db.query(
      "insert into pilot_google_links(organization_id,user_id,product,account,refresh_encrypted) values ($1,$2,'contacts','test','test')",
      [org, user],
    );
    const run = async (id: string, p: string) =>
      (
        await db.query<{ result: string }>(
          "select pilot_contact($1,$2,'test',$3,'Ana','5547999991111',array['5547999991111','554799991111'],'') as result",
          [id, user, p],
        )
      ).rows[0].result;
    await expect(run(other, "people/a")).rejects.toThrow("pilot_access");
    expect(await run(org, "people/a")).toBe("created");
    expect(await run(org, "people/a")).toBe("refreshed");
    expect(await run(org, "people/b")).toBe("review");
    expect((await db.query("select * from leads")).rows).toHaveLength(1);
    await db.exec("set role authenticated");
    await expect(
      db.query("select * from pilot_google_links"),
    ).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 30000);
