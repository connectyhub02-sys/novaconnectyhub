import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getMaintenanceVaultSnapshot, maintenanceIntegrations } from "@/lib/maintenance-vault";
import { resolveMaintenanceFieldSource, type FieldSource } from "@/lib/maintenance-layout";
import * as sourcePolicy from "@/lib/google/oauth-credential-source";
import { serverModuleHarness } from "./helpers/server-module-harness";
import type * as OAuth from "@/lib/client-os/guided-oauth";

const names = ["GOOGLE_ADS_CLIENT_ID", "GOOGLE_ADS_CLIENT_SECRET", "GOOGLE_ADS_DEVELOPER_TOKEN", "GOOGLE_OAUTH_REDIRECT_URI", "GOOGLE_ENABLED_SCOPES", "YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"];
beforeEach(() => { for (const name of names) vi.stubEnv(name, ""); vi.stubEnv("CREDENTIAL_ENCRYPTION_KEY", "test-only"); vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://example.test"); });
afterEach(() => vi.unstubAllEnvs());
const shared = { youtube: { YOUTUBE_CLIENT_ID: "shared-id", YOUTUBE_CLIENT_SECRET: "shared-secret" } };
type Values = Record<string, Record<string, string>>;
function setup(values: Values = shared, admin = true) {
  const audit = vi.fn().mockResolvedValue({ error: null });
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "admin" } } }) },
    from() {
      let integration = "";
      const query = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn((key: string, value: string) => { if (key === "integration_id") integration = value; return query; }),
        is: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
        maybeSingle: async () => ({ data: { is_platform_admin: admin } }),
        order: async () => ({ data: Object.entries(values[integration] ?? {}).map(([env_name, value]) => ({ env_name, encrypted_value: value, value_preview: "masked" })) }),
        insert: audit,
      };
      return query;
    },
  };
  const crypto = { decryptCredentialValue: (value: string) => { if (value === "corrupt") throw new Error("bad"); return value; } };
  const oauth = serverModuleHarness<typeof OAuth>("src/lib/client-os/guided-oauth.ts", {
    "@/lib/google/oauth-credential-source": sourcePolicy,
    "@/lib/security/credentials-crypto": crypto,
  });
  const loadConfig = vi.fn(oauth.loadGoogleGuidedOAuthConfig);
  const fetch = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>().mockResolvedValueOnce(Response.json({ access_token: "remote-test-token" })).mockResolvedValueOnce(Response.json({ resourceNames: ["customers/123"] }));
  const route = serverModuleHarness<typeof import("../src/app/api/admin/integrations/[integrationId]/test/route")>("src/app/api/admin/integrations/[integrationId]/test/route.ts", {
    "next/server": { NextResponse },
    "@/lib/maintenance-vault": { maintenanceIntegrations },
    "@/lib/client-os/guided-oauth": { loadGoogleGuidedOAuthConfig: loadConfig },
    "@/lib/security/credentials-crypto": crypto,
    "@/lib/supabase/env": { isSupabaseAuthConfigured: () => true },
    "@/lib/supabase/server": { createClient: async () => client },
  }, [], { fetch, URLSearchParams, AbortController, setTimeout, clearTimeout });
  const run = () => route.POST(new Request("https://example.test/api/admin/integrations/google-ads/test", { method: "POST" }), { params: Promise.resolve({ integrationId: "google-ads" }) });
  return { client, loadConfig, fetch, audit, run, oauth };
}

function snapshot(values: Values) {
  return getMaintenanceVaultSnapshot({ storedCredentials: Object.entries(values).flatMap(([integration_id, fields]) => Object.keys(fields).map((env_name) => ({ integration_id, env_name, value_preview: "masked" }))) }).integrations.find((item) => item.id === "google-ads")!;
}

describe("Google maintenance uses the connected OAuth configuration", () => {
  it("recognizes the shared pair and no longer requires the retired token", async () => {
    const state = snapshot(shared);
    expect(state.missingRequired).toBe(0);
    expect(state.fields.filter((f) => f.source === "shared").map((f) => f.env)).toEqual(["GOOGLE_ADS_CLIENT_ID", "GOOGLE_ADS_CLIENT_SECRET"]);
    expect(state.fields.find((f) => f.env === "GOOGLE_ADS_DEVELOPER_TOKEN")?.requirement).toBe("optional");
    const s = setup(); const response = await s.run(); const body = await response.json();
    expect(response.status).toBe(200); expect(body.message).toContain("Configuração Google pronta");
    expect(body.details.join(" ")).toContain("não consulta contas");
    expect(s.loadConfig).toHaveBeenCalledWith({ client: s.client }); expect(s.fetch).not.toHaveBeenCalled();
    expect(JSON.stringify(body)).not.toContain("shared-secret");
    expect(s.audit).toHaveBeenCalled();
  });
  it("does not mix a dedicated client ID with the shared secret", async () => {
    const values = { ...shared, "google-ads": { GOOGLE_ADS_CLIENT_ID: "dedicated-id" } };
    expect(snapshot(values).missingRequired).toBe(1);
    const s = setup(values); expect((await s.run()).status).toBe(502); expect(s.fetch).not.toHaveBeenCalled();
  });
  it("uses the dedicated pair when complete", async () => {
    const values = { ...shared, "google-ads": { GOOGLE_ADS_CLIENT_ID: "dedicated-id", GOOGLE_ADS_CLIENT_SECRET: "dedicated-secret" } };
    const s = setup(values);
    expect(await s.oauth.loadGoogleGuidedOAuthConfig({ client: s.client as unknown as SupabaseClient })).toMatchObject({ clientId: "dedicated-id", clientSecret: "dedicated-secret", developerToken: "" });
    expect(snapshot(values).fields.filter((f) => f.source === "shared")).toHaveLength(0);
  });
  it("does not count an orphan dedicated secret in place of a missing shared secret", async () => {
    const values = { youtube: { YOUTUBE_CLIENT_ID: "shared-id" }, "google-ads": { GOOGLE_ADS_CLIENT_SECRET: "orphan" } };
    expect(snapshot(values).missingRequired).toBe(1);
    expect((await setup(values).run()).status).toBe(502);
  });
  it("detects missing and undecryptable configuration without provider calls", async () => {
    expect(snapshot({}).missingRequired).toBe(2);
    const cases: Values[] = [{}, { youtube: { YOUTUBE_CLIENT_ID: "shared-id", YOUTUBE_CLIENT_SECRET: "corrupt" } }];
    for (const values of cases) {
      const s = setup(values); expect((await s.run()).status).toBe(502); expect(s.fetch).not.toHaveBeenCalled();
    }
  });
  it("supports a shared environment pair and default callback", async () => {
    vi.stubEnv("YOUTUBE_CLIENT_ID", "env-id"); vi.stubEnv("YOUTUBE_CLIENT_SECRET", "env-secret");
    expect(snapshot({}).missingRequired).toBe(0);
    const s = setup({}); const config = await s.oauth.loadGoogleGuidedOAuthConfig({ client: s.client as unknown as SupabaseClient });
    expect(config).toMatchObject({ clientId: "env-id", clientSecret: "env-secret", redirectUri: "https://example.test/api/dashboard/integrations/google/callback" });
  });
  it("recomputes shared presence after the UI refreshes or deletes credentials", () => {
    const sources = new Map<string, FieldSource>([["youtube:YOUTUBE_CLIENT_ID", "vault"], ["youtube:YOUTUBE_CLIENT_SECRET", "vault"]]);
    const read = (id: string, env: string) => sources.get(`${id}:${env}`) ?? "missing";
    expect(resolveMaintenanceFieldSource("google-ads", "GOOGLE_ADS_CLIENT_SECRET", read)).toBe("shared");
    sources.delete("youtube:YOUTUBE_CLIENT_SECRET");
    expect(resolveMaintenanceFieldSource("google-ads", "GOOGLE_ADS_CLIENT_SECRET", read)).toBe("missing");
    sources.set("google-ads:GOOGLE_ADS_CLIENT_ID", "environment");
    expect(resolveMaintenanceFieldSource("google-ads", "GOOGLE_ADS_CLIENT_SECRET", read)).toBe("missing");
  });
  it("keeps real legacy read tests working without a developer-token header", async () => {
    const s = setup({ ...shared, "google-ads": { GOOGLE_ADS_REFRESH_TOKEN: "test-refresh" } });
    const response = await s.run(); expect(response.status).toBe(200);
    expect(s.fetch).toHaveBeenCalledTimes(2);
    expect(s.fetch.mock.calls[1][1]?.headers).not.toHaveProperty("developer-token");
  });
  it("denies a non-admin before loading credentials or calling Google", async () => {
    const s = setup(shared, false); expect((await s.run()).status).toBe(403);
    expect(s.loadConfig).not.toHaveBeenCalled(); expect(s.fetch).not.toHaveBeenCalled(); expect(s.audit).not.toHaveBeenCalled();
  });
});
