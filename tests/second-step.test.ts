import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({ aal: "aal1", factors: [] as Array<{ status: string }> }));
vi.mock("@/lib/supabase/env", () => ({ getSupabasePublicEnv: () => ({ configured: true, url: "https://example.test", publishableKey: "test" }) }));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({
  auth: {
    getUser: async () => ({ data: { user: { id: "admin", factors: state.factors } } }),
    getSession: async () => ({ data: { session: { access_token: `h.${Buffer.from(JSON.stringify({ aal: state.aal })).toString("base64url")}.s` } } }),
  },
  from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { is_platform_admin: true }, error: null }) }; return q; },
}) }));
import { updateSession } from "../src/lib/supabase/proxy";
import { secondStepDestination, tokenLevel } from "../src/lib/auth/second-step";

const open = (path: string) => updateSession(new NextRequest(`https://www.connectyhub.com.br${path}`));

describe("second step of the administrator login", () => {
  beforeEach(() => { state.aal = "aal1"; state.factors = [{ status: "verified" }]; });
  it("sends every panel page to the code screen and keeps the destination", async () => {
    for (const path of ["/admin", "/admin/seguranca?h=168", "/dashboard"]) {
      const url = new URL((await open(path)).headers.get("location")!);
      expect([url.pathname, url.searchParams.get("next")]).toEqual(["/confirmar-acesso", path]);
    }
    expect((await open("/login?next=/admin/leads")).headers.get("location")).toContain("/confirmar-acesso?next=%2Fadmin%2Fleads");
  });
  it("blocks the APIs, and leaves only the way in and out", async () => {
    for (const path of ["/api/admin/suporte", "/api/dashboard/account", "/api/account/completion"]) expect((await open(path)).status).toBe(403);
    for (const path of ["/confirmar-acesso", "/auth/signout", "/api/account/nova-senha", "/"]) expect((await open(path)).headers.get("x-middleware-next")).toBe("1");
  });
  it("lets in after the code, or when no authenticator was turned on", async () => {
    state.aal = "aal2"; expect((await open("/admin")).headers.get("x-middleware-next")).toBe("1");
    state.aal = "aal1"; state.factors = [{ status: "unverified" }]; expect((await open("/admin")).headers.get("x-middleware-next")).toBe("1");
  });
  it("never trusts a broken token nor an outside destination", () => {
    expect([tokenLevel(null), tokenLevel("x"), tokenLevel("a.b.c")]).toEqual(["aal1", "aal1", "aal1"]);
    for (const next of ["//evil.test", "https://evil.test", "/admin\\@evil", "/loja/x", null]) expect(secondStepDestination(next)).toBe("/admin");
    expect(secondStepDestination("/admin/leads")).toBe("/admin/leads");
  });
});

it("only gives admin rights in the database after the code", async () => {
  const db = new PGlite(), admin = "00000000-0000-4000-8000-00000000000a", plain = "00000000-0000-4000-8000-00000000000b";
  await db.exec(`create schema auth; create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('t.jwt',true),''),'{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    create table auth.mfa_factors(user_id uuid, status text);
    create table profiles(id uuid primary key, is_platform_admin boolean); create table platform_whatsapp_sectors(id int); create table push_subscriptions(id int);
    insert into profiles values('${admin}',true),('${plain}',true); insert into auth.mfa_factors values('${admin}','verified'),('${plain}','unverified');`);
  await db.exec(readFileSync("supabase/migrations/0395_platform_admin_second_step.sql", "utf8"));
  const is = async (jwt: object, arg = "") => { await db.query("select set_config('t.jwt',$1,false)", [JSON.stringify(jwt)]); return (await db.query<{ ok: boolean }>(`select is_platform_admin(${arg}) ok`)).rows[0].ok; };
  expect(await is({ sub: admin, aal: "aal1" })).toBe(false);
  expect(await is({ sub: admin })).toBe(false);
  expect(await is({ sub: admin, aal: "aal2" })).toBe(true);
  expect(await is({ sub: plain, aal: "aal1" })).toBe(true);
  expect(await is({}, `'${admin}'`)).toBe(true); // server job
  expect(await is({})).toBe(false);
  await db.close();
});
