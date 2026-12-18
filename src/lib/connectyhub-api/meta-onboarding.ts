import "server-only";

import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GatewayHttpError, type GatewayAuthContext } from "./gateway";
import { onboardingState, onboardingTokenHash, onboardingTtlMs, type OnboardingKind } from "./meta-api-policy";

const appOrigin = () => {
  try { return new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "").origin; } catch { return "https://www.connectyhub.com.br"; }
};

type SessionRow = { id: string; client_id: string; organization_id: string; kind: OnboardingKind; status: string; return_url: string | null; baseline_at: string; opened_at: string | null; completed_at: string | null; expires_at: string; created_at: string };

/** Connected assets of the company: what the API may act on, never chosen by the key. */
export async function metaConnections(client: SupabaseClient, organizationId: string) {
  const [integration, numbers] = await Promise.all([
    client.from("organization_integrations").select("status,scopes,metadata,connected_at").eq("organization_id", organizationId).eq("provider_id", "meta-ads").maybeSingle(),
    client.from("meta_whatsapp_connections").select("phone_number_id,waba_id,display_phone,verified_name,status,connected_at").eq("organization_id", organizationId),
  ]);
  if (integration.error || numbers.error) throw new GatewayHttpError(503, "connections_unavailable", "Não foi possível consultar as conexões agora.");
  const metadata = (integration.data?.metadata ?? {}) as Record<string, unknown>;
  const pick = (key: string) => {
    const value = Object.hasOwn(metadata, `selected_${key}`) ? metadata[`selected_${key}`] : metadata[key];
    return typeof value === "string" && value ? value : null;
  };
  return {
    meta: integration.data ? {
      status: integration.data.status,
      granted_permissions: integration.data.scopes ?? [],
      facebook_page_id: pick("facebook_page_id"),
      instagram_business_id: pick("instagram_business_id"),
      ad_account_id: pick("ad_account_id"),
      connected_at: integration.data.connected_at,
    } : null,
    whatsapp_numbers: (numbers.data ?? []).map((row) => ({ connection_id: row.phone_number_id, waba_id: row.waba_id, display_phone: row.display_phone, verified_name: row.verified_name, status: row.status, connected_at: row.connected_at })),
  };
}

/** A link the company opens to connect or reconnect its Meta assets. Shown once; only the hash is kept. */
export async function createOnboardingSession(auth: GatewayAuthContext, input: { kind: OnboardingKind; returnUrl: string | null }) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + onboardingTtlMs).toISOString();
  const saved = await auth.client.from("connectyhub_meta_onboarding_sessions").insert({
    client_id: auth.apiClient.id, organization_id: auth.apiClient.organization_id, api_key_id: auth.apiKey.id,
    kind: input.kind, token_hash: onboardingTokenHash(token), return_url: input.returnUrl, expires_at: expires,
  }).select("id,kind,status,expires_at,created_at").single();
  if (saved.error) throw new GatewayHttpError(503, "onboarding_not_created", "Não foi possível criar o link agora.");
  return { id: saved.data.id, kind: saved.data.kind, status: "pending", url: `${appOrigin()}/conectar/meta/${token}`, expires_at: saved.data.expires_at };
}

/** Completed once the matching connection changed after the link was created. */
async function completion(client: SupabaseClient, session: SessionRow) {
  if (session.completed_at) return session.completed_at;
  if (session.kind === "whatsapp") {
    // More than one sender can already belong to this company.
    const row = await client.from("meta_whatsapp_connections").select("connected_at,status")
      .eq("organization_id", session.organization_id).eq("status", "connected")
      .gt("connected_at", session.baseline_at).order("connected_at", { ascending: false }).limit(1).maybeSingle();
    if (row.error) throw new GatewayHttpError(503, "connections_unavailable", "Não foi possível confirmar o cadastro agora.");
    const at = row.data?.connected_at;
    return row.data?.status === "connected" && at && Date.parse(at) > Date.parse(session.baseline_at) ? at : null;
  }
  const row = await client.from("organization_integrations").select("status,connected_at").eq("organization_id", session.organization_id).eq("provider_id", "meta-ads").maybeSingle();
  const at = row.data?.connected_at;
  return row.data?.status === "connected" && at && Date.parse(at) > Date.parse(session.baseline_at) ? at : null;
}

export async function readOnboardingSession(client: SupabaseClient, filter: { clientId: string; id: string } | { tokenHash: string }) {
  let query = client.from("connectyhub_meta_onboarding_sessions").select("*");
  query = "tokenHash" in filter ? query.eq("token_hash", filter.tokenHash) : query.eq("client_id", filter.clientId).eq("id", filter.id);
  const loaded = await query.maybeSingle<SessionRow>();
  if (loaded.error) throw new GatewayHttpError(503, "onboarding_unavailable", "Não foi possível consultar o link agora.");
  if (!loaded.data) return null;
  const session = loaded.data;
  const completedAt = onboardingState(session) === "expired" ? session.completed_at : await completion(client, session);
  if (completedAt && !session.completed_at) {
    await client.from("connectyhub_meta_onboarding_sessions").update({ status: "completed", completed_at: completedAt }).eq("id", session.id).is("completed_at", null);
    session.completed_at = completedAt; session.status = "completed";
  }
  return session;
}

export function publicOnboardingSession(session: SessionRow) {
  return { id: session.id, kind: session.kind, status: onboardingState(session), created_at: session.created_at, opened_at: session.opened_at, completed_at: session.completed_at, expires_at: session.expires_at };
}

export const onboardingDestination = (kind: OnboardingKind) => kind === "whatsapp" ? "/dashboard/chat-meta?tab=numbers" : "/dashboard/redes-sociais/contas";
