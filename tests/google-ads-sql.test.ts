import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
it("creates the Google Ads tables twice without harm, imports each lead once and stays closed to the browser", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create table organizations(id uuid primary key);
      create table leads(id uuid primary key default gen_random_uuid(),organization_id uuid,channel text,display_name text,source text,status text,last_event_summary text,metadata jsonb);`);
    const sql = readFileSync("supabase/migrations/0349_google_ads_panel.sql", "utf8"); await db.exec(sql); await db.exec(sql);
    const org = randomUUID(), other = randomUUID(); await db.query("insert into organizations values($1),($2)", [org, other]);
    const add = (o: string) => db.query<{ id: string | null }>("select import_google_ads_lead($1,'1234567890','s1','55','Camp','abc',now(),$2) as id", [o, JSON.stringify({ display_name: "Ana", outreach_authorized: true })]);
    expect((await add(org)).rows[0].id).toBeTruthy(); expect((await add(org)).rows[0].id).toBeNull(); expect((await add(other)).rows[0].id).toBeTruthy();
    const leads = await db.query<{ metadata: Record<string, unknown>; channel: string }>("select metadata,channel from leads where organization_id=$1", [org]);
    expect(leads.rows).toHaveLength(1); expect(leads.rows[0].channel).toBe("google_lead_form"); expect(leads.rows[0].metadata.outreach_authorized).toBe(false);
    const rights = await db.query("select has_table_privilege('authenticated','google_ads_campaigns','SELECT') as a,has_table_privilege('service_role','google_ads_campaigns','DELETE') as b,has_function_privilege('anon','import_google_ads_lead(uuid,text,text,text,text,text,timestamptz,jsonb)','EXECUTE') as c");
    expect(rights.rows[0]).toEqual({ a: false, b: false, c: false });
  } finally { await db.close(); }
}, 300000);
