import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { createMetaOAuthState, hashMetaOAuthState, META_OAUTH_STATE_TTL_SECONDS } from "@/lib/meta/oauth-state";
import { decryptCredentialValue, encryptCredentialValue } from "@/lib/security/credentials-crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { callTikTok, forgetReads, rows } from "./client";

const table = "tiktok_ads_connections";
export type Advertiser = { id: string; name: string };
export type TikTokAdsConnection = { available: boolean; ready: boolean; connected: boolean; advertisers: Advertiser[]; selected: string | null };
/** Open to everyone with TIKTOK_ADS_ENABLED=true; before that, only to the companies listed for the real test. */
export const tiktokAdsAvailable = (organizationId: string) => process.env.TIKTOK_ADS_ENABLED === "true" || (process.env.TIKTOK_ADS_ORGANIZATIONS ?? "").split(",").map(v => v.trim()).includes(organizationId);
export const tiktokAdsCookie = () => { const secure = new URL(getAppBaseUrl()).protocol === "https:"; return { name: `${secure ? "__Host-" : ""}tiktok-ads-oauth`, httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge: META_OAUTH_STATE_TTL_SECONDS }; };

export async function loadTikTokBusinessApp(client: SupabaseClient) {
  const names = ["TIKTOK_BUSINESS_APP_ID", "TIKTOK_BUSINESS_APP_SECRET"];
  const r = await client.from("integration_credentials").select("env_name,encrypted_value").eq("scope", "platform").is("organization_id", null).eq("integration_id", "tiktok-business").in("env_name", names).order("updated_at", { ascending: false });
  if (r.error) throw Error("Não foi possível consultar a configuração do TikTok.");
  const pick = (name: string) => { const row = (r.data ?? []).find(x => x.env_name === name); return row ? decryptCredentialValue(row.encrypted_value) : process.env[name]?.trim(); };
  const appId = pick(names[0]), secret = pick(names[1]);
  return appId && secret && process.env.CREDENTIAL_ENCRYPTION_KEY ? { appId, secret } : null;
}
export async function tiktokAdsConnection(organizationId: string, client = createServiceClient()): Promise<TikTokAdsConnection> {
  const available = tiktokAdsAvailable(organizationId), [row, app] = await Promise.all([client.from(table).select("status,advertisers,advertiser_id").eq("organization_id", organizationId).maybeSingle(), loadTikTokBusinessApp(client).catch(() => null)]);
  return { available, ready: Boolean(app) && !row.error, connected: row.data?.status === "connected", advertisers: rows(row.data?.advertisers).map(a => ({ id: String(a.id), name: String(a.name) })), selected: row.data?.advertiser_id ?? null };
}
export async function startTikTokAds(client: SupabaseClient, organizationId: string, userId: string, shell: "client" | "admin") {
  if (!tiktokAdsAvailable(organizationId)) throw Error("O TikTok Ads ainda não foi liberado para esta empresa.");
  const app = await loadTikTokBusinessApp(client); if (!app) throw Error("Falta cadastrar a chave do aplicativo TikTok para Empresas na manutenção de credenciais.");
  const state = createMetaOAuthState(), now = new Date();
  const saved = await client.from(table).upsert({ organization_id: organizationId, state_hash: hashMetaOAuthState(state), state_user: userId, state_shell: shell, state_expires_at: new Date(now.getTime() + META_OAUTH_STATE_TTL_SECONDS * 1000).toISOString(), updated_at: now.toISOString() }, { onConflict: "organization_id" });
  if (saved.error) throw Error("Não foi possível iniciar a conexão.");
  const url = new URL("https://business-api.tiktok.com/portal/auth");
  url.searchParams.set("app_id", app.appId); url.searchParams.set("state", state); url.searchParams.set("redirect_uri", `${getAppBaseUrl()}/api/dashboard/social/tiktok-business/callback`);
  return { url: url.toString(), state };
}
/** The attempt this browser started. It is used once: a second return with the same address finds nothing. */
export async function claimTikTokAttempt(client: SupabaseClient, state: string, userId: string) {
  const found = await client.from(table).update({ state_hash: null }).eq("state_hash", hashMetaOAuthState(state)).eq("state_user", userId).gt("state_expires_at", new Date().toISOString()).select("organization_id,state_shell").maybeSingle();
  if (found.error || !found.data) throw Error("Autorização expirada."); return { organizationId: String(found.data.organization_id), shell: found.data.state_shell === "admin" ? "admin" as const : "client" as const };
}
export async function finishTikTokAds(client: SupabaseClient, organizationId: string, userId: string, authCode: string) {
  const app = await loadTikTokBusinessApp(client); if (!app) throw Error("Configuração indisponível.");
  const granted = await callTikTok("POST", "oauth2/access_token", null, { app_id: app.appId, secret: app.secret, auth_code: authCode }), token = typeof granted.access_token === "string" ? granted.access_token : "";
  if (!token) throw Error("O TikTok não entregou a autorização.");
  const list = rows((await callTikTok("GET", "oauth2/advertiser/get", token, { app_id: app.appId, secret: app.secret })).list).map(a => ({ id: String(a.advertiser_id ?? ""), name: String(a.advertiser_name ?? "Conta").slice(0, 160) })).filter(a => /^\d{5,25}$/.test(a.id)).slice(0, 500);
  const before = await client.from(table).select("advertiser_id").eq("organization_id", organizationId).maybeSingle(), chosen = list.find(a => a.id === before.data?.advertiser_id) ?? (list.length === 1 ? list[0] : null), now = new Date().toISOString();
  const saved = await client.from(table).update({ status: "connected", encrypted_token: encryptCredentialValue(token), advertisers: list, advertiser_id: chosen?.id ?? null, advertiser_name: chosen?.name ?? null, scopes: Array.isArray(granted.scope) ? granted.scope : [], connected_by: userId, connected_at: now, updated_at: now }).eq("organization_id", organizationId).select("organization_id").maybeSingle();
  if (saved.error || !saved.data) throw Error("Não foi possível guardar a conexão.");
  forgetReads(organizationId);
  await client.from("maintenance_audit_logs").insert({ actor_id: userId, event_type: "tiktok_ads_connect", target_table: table, metadata: { organization_id: organizationId, accounts: list.length } });
  return { accounts: list.length };
}
export async function selectAdvertiser(client: SupabaseClient, organizationId: string, userId: string, id: string) {
  const account = (await tiktokAdsConnection(organizationId, client)).advertisers.find(a => a.id === id); if (!account) throw Error("Esta conta não está entre as que você autorizou.");
  const r = await client.from(table).update({ advertiser_id: account.id, advertiser_name: account.name, updated_at: new Date().toISOString() }).eq("organization_id", organizationId).eq("status", "connected").select("organization_id").maybeSingle(); if (r.error || !r.data) throw Error("Não foi possível escolher a conta.");
  forgetReads(organizationId); await client.from("maintenance_audit_logs").insert({ actor_id: userId, event_type: "tiktok_ads_account_select", target_table: table, metadata: { organization_id: organizationId, advertiser_id: account.id } }); return { ok: true };
}
/** Takes the permission back at TikTok and forgets the key here. Campaigns keep running at TikTok as they are. */
export async function disconnectTikTokAds(client: SupabaseClient, organizationId: string, userId: string) {
  const row = await client.from(table).select("encrypted_token").eq("organization_id", organizationId).maybeSingle(), app = await loadTikTokBusinessApp(client).catch(() => null); let revoked = false;
  if (row.data?.encrypted_token && app) revoked = await callTikTok("POST", "oauth2/revoke_token", null, { app_id: app.appId, secret: app.secret, access_token: decryptCredentialValue(row.data.encrypted_token) }).then(() => true, () => false);
  const r = await client.from(table).update({ status: "disconnected", encrypted_token: null, advertisers: [], advertiser_id: null, advertiser_name: null, scopes: [], state_hash: null, updated_at: new Date().toISOString() }).eq("organization_id", organizationId); if (r.error) throw Error("Não foi possível desconectar.");
  // Rules act alone: without the connection they stay off until somebody turns them on again.
  await client.from("tiktok_ads_rules").update({ enabled: false }).eq("organization_id", organizationId).eq("enabled", true);
  forgetReads(organizationId); await client.from("maintenance_audit_logs").insert({ actor_id: userId, event_type: "tiktok_ads_disconnect", target_table: table, metadata: { organization_id: organizationId, revoked } }); return { ok: true, revoked };
}
