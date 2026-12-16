import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deliverAiWebhook } from "@/lib/ai-api/webhook-transport";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { assertOrganizationFeatureAccess } from "@/lib/billing/access-control";
import { metaEventFamily } from "./meta-api-policy";

/**
 * Delivers one meta.* event (message, comment, lead, publish) to a client webhook with the same
 * signature and history as the official API. Access is checked again at delivery time: a revoked
 * key, a paused project, a family turned off by the administration or the global switch stop it.
 */
export async function deliverMetaApiWebhook(db: SupabaseClient, id: string) {
  const loaded = await db.from("connectyhub_webhook_deliveries").select("*").eq("id", id).like("event_type", "meta.%").maybeSingle();
  if (loaded.error || !loaded.data) throw new Error("Evento Meta indisponível.");
  const row = loaded.data;
  if (row.status === "delivered" || row.attempt_count >= 6) return { skipped: true };
  const claimed = await db.from("connectyhub_webhook_deliveries")
    .update({ attempt_count: row.attempt_count + 1, official_next_attempt_at: new Date(Date.now() + Math.min(60, 2 ** row.attempt_count) * 60_000).toISOString() })
    .eq("id", id).eq("attempt_count", row.attempt_count).lte("official_next_attempt_at", new Date().toISOString()).select("id").maybeSingle();
  if (claimed.error || !claimed.data) return { skipped: true };
  try {
    await assertOrganizationFeatureAccess({ organizationId: row.organization_id, featureCode: "connectyhub_api", client: db });
    const family = metaEventFamily(row.event_type);
    const [endpoint, project, apiClient, settings, global, key] = await Promise.all([
      db.from("connectyhub_webhook_endpoints").select("url,status,secret_encrypted").eq("id", row.endpoint_id).eq("client_id", row.client_id).eq("organization_id", row.organization_id).maybeSingle(),
      db.from("connectyhub_official_api_projects").select("enabled").eq("client_id", row.client_id).maybeSingle(),
      db.from("connectyhub_api_clients").select("status").eq("id", row.client_id).eq("organization_id", row.organization_id).maybeSingle(),
      db.from("connectyhub_meta_api_settings").select("disabled_families").eq("client_id", row.client_id).maybeSingle(),
      db.from("connectyhub_meta_api_global").select("enabled").eq("id", true).maybeSingle(),
      db.from("connectyhub_api_keys").select("id").eq("client_id", row.client_id).eq("status", "active").overlaps("scopes", ["meta:read", "whatsapp:read"])
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).limit(1).maybeSingle(),
    ]);
    const blocked = [endpoint, project, apiClient, settings, global, key].some((result) => result.error)
      || endpoint.data?.status !== "active" || !endpoint.data.secret_encrypted || !project.data?.enabled || apiClient.data?.status !== "active"
      || global.data?.enabled === false || !key.data || !family || (settings.data?.disabled_families ?? []).includes(family);
    if (blocked) throw new Error("Acesso indisponível.");
    const status = await deliverAiWebhook(endpoint.data!.url, decryptCredentialValue(endpoint.data!.secret_encrypted), String(row.payload.event_id), row.payload);
    const ok = status >= 200 && status < 300;
    const saved = await db.from("connectyhub_webhook_deliveries").update({ status: ok ? "delivered" : "failed", status_code: status, error_message: ok ? null : "Destino recusou o evento.", delivered_at: ok ? new Date().toISOString() : null }).eq("id", id);
    if (saved.error) throw new Error("Evento não registrado.");
    return { ok, status };
  } catch {
    await db.from("connectyhub_webhook_deliveries").update({ status: "failed", error_message: "Confira o acesso do projeto, as áreas liberadas e o destino HTTPS do webhook." }).eq("id", id);
    return { ok: false };
  }
}

export async function sweepMetaApiWebhooks(db: SupabaseClient) {
  const rows = await db.from("connectyhub_webhook_deliveries").select("id").like("event_type", "meta.%").in("status", ["queued", "failed"])
    .lt("attempt_count", 6).lte("official_next_attempt_at", new Date().toISOString()).order("created_at").limit(20);
  if (rows.error) throw new Error("Fila de eventos Meta indisponível.");
  const results = [];
  for (const row of rows.data ?? []) results.push(await deliverMetaApiWebhook(db, row.id));
  return { processed: results.length, delivered: results.filter((result) => "ok" in result && result.ok).length };
}
