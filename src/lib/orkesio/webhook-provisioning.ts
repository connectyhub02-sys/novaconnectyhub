import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { encryptCredentialValue, decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { callOrkesio, inboxFromToken, OrkesioError, type OrkesioInbox } from "./client";
import { orkesioWebhookEvents } from "./webhook-events";
import { readLimits } from "./business";
import { recordInstanceRestriction } from "./restriction";

type ProviderWebhook = {
  id: string;
  url: string;
  format?: string;
  enabled?: boolean;
  events?: string[];
  secret?: string;
  health?: Record<string, unknown> | null;
};

type InstanceRow = {
  id: string;
  organization_id: string;
  provider_instance_id: string | null;
  instance_token_encrypted: string | null;
};

type HookRow = { whatsapp_instance_id: string; provider_webhook_id: string; url: string };

export function orkesioWebhookUrl(instanceId: string) {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.connectyhub.com.br").replace(/\/$/, "");
  return `${appUrl}/api/webhooks/orkesio/${instanceId}`;
}

export function isOrkesioSignedWebhookEnabled() {
  return process.env.ORKESIO_SIGNED_WEBHOOKS !== "off";
}

/**
 * Makes sure every connected number has our signed Orkesio webhook, re-enables it when the
 * provider turned it off after failures, recreates it if it was deleted, and keeps its health.
 * The legacy v1 webhook is never touched.
 */
export async function ensureOrkesioWebhooks(client: SupabaseClient, options: { limit?: number } = {}) {
  if (!isOrkesioSignedWebhookEnabled()) return { status: "disabled" as const, created: 0, repaired: 0, checked: 0, errors: [] as string[] };
  const credentials = await loadUazapiCredentials(client);
  const [{ data: instances }, { data: hooks }] = await Promise.all([
    client.from("whatsapp_instances")
      .select("id, organization_id, provider_instance_id, instance_token_encrypted")
      .eq("status", "connected")
      .not("instance_token_encrypted", "is", null)
      .limit(options.limit ?? 200),
    client.from("orkesio_webhooks").select("whatsapp_instance_id, provider_webhook_id, url"),
  ]);
  const known = new Map(((hooks ?? []) as HookRow[]).map((hook) => [hook.whatsapp_instance_id, hook]));
  let created = 0;
  let repaired = 0;
  let checked = 0;
  const errors: string[] = [];

  for (const instance of (instances ?? []) as InstanceRow[]) {
    try {
      const token = decryptCredentialValue(instance.instance_token_encrypted!);
      const inbox = await inboxFromToken(credentials.baseUrl, token, instance.provider_instance_id);
      await refreshInstanceLimits(client, inbox, instance.id).catch(() => null);
      const result = await ensureOne(client, inbox, instance, known.get(instance.id) ?? null);
      checked += 1;
      if (result === "created") created += 1;
      if (result === "repaired") repaired += 1;
    } catch (error) {
      errors.push(`${instance.id.slice(0, 8)}: ${error instanceof Error ? error.message : "erro"}`);
    }
  }

  await client.from("orkesio_webhook_receipts").delete().lt("received_at", new Date(Date.now() - 2 * 86400000).toISOString());
  return { status: "ok" as const, created, repaired, checked, errors };
}

async function ensureOne(client: SupabaseClient, inbox: OrkesioInbox, instance: InstanceRow, hook: HookRow | null) {
  const url = orkesioWebhookUrl(instance.id);
  const list = await callOrkesio<{ webhooks?: ProviderWebhook[] }>(inbox, { path: "/webhooks" });
  const remote = (list.webhooks ?? []).find((item) => item.id === hook?.provider_webhook_id)
    ?? (list.webhooks ?? []).find((item) => item.url === url && item.format !== "v1");

  if (hook && remote) {
    let repaired = false;
    if (remote.enabled === false) {
      await callOrkesio(inbox, { method: "PATCH", path: `/webhooks/${remote.id}`, body: { enabled: true } });
      repaired = true;
    }
    await client.from("orkesio_webhooks").update({
      provider_webhook_id: remote.id,
      health: remote.health ?? null,
      updated_at: new Date().toISOString(),
    }).eq("whatsapp_instance_id", instance.id);
    return repaired ? "repaired" : "ok";
  }

  // Lost our record of the secret (or never had it): rotate to receive a fresh one.
  if (remote) {
    const rotated = await callOrkesio<ProviderWebhook>(inbox, { method: "PATCH", path: `/webhooks/${remote.id}`, body: { rotate_secret: true, enabled: true } });
    await saveHook(client, instance, remote.id, url, rotated.secret, rotated.health);
    return "repaired";
  }

  if ((list.webhooks ?? []).length >= 5) {
    throw new OrkesioError({ status: 409, code: "webhook_limit", message: "O número já tem 5 webhooks no Orkesio." });
  }
  const createdHook = await callOrkesio<ProviderWebhook>(inbox, {
    method: "POST",
    path: "/webhooks",
    body: { url, name: "ConnectyHub (assinado)", events: [...orkesioWebhookEvents], retries: 3, format: "orkesio", enabled: true },
  });
  await saveHook(client, instance, createdHook.id, url, createdHook.secret, createdHook.health);
  return "created";
}

async function saveHook(client: SupabaseClient, instance: InstanceRow, providerId: string, url: string, secret: string | undefined, health: unknown) {
  if (!secret || !secret.startsWith("whsec_") || secret.includes("…")) {
    throw new OrkesioError({ status: 502, code: "missing_secret", message: "O Orkesio não devolveu o segredo do webhook." });
  }
  const { error } = await client.from("orkesio_webhooks").upsert({
    whatsapp_instance_id: instance.id,
    organization_id: instance.organization_id,
    provider_webhook_id: providerId,
    url,
    events: [...orkesioWebhookEvents],
    secret_encrypted: encryptCredentialValue(secret),
    health: health ?? null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

/** Keeps the WhatsApp new-conversation restriction of a number current (used to hold sends to new contacts). */
export async function refreshInstanceLimits(client: SupabaseClient, inbox: OrkesioInbox, instanceId: string) {
  const limits = readLimits(await callOrkesio(inbox, { path: "/inbox/limits" }));
  const restriction = limits.restriction
    ? { code: limits.restriction.code, until: limits.restriction.until, at: new Date().toISOString(), source: "limits" as const }
    : limits.canStartChats === false
      ? { code: "new_chat_limit", until: limits.quota?.resetsAt ?? null, at: new Date().toISOString(), source: "limits" as const }
      : null;
  await recordInstanceRestriction(client, instanceId, restriction);
  if (restriction) await pauseCampaignsWhileRestricted(client, inbox, instanceId).catch(() => null);
  return limits;
}

/**
 * While WhatsApp restricts the number, running and scheduled campaigns are paused (never deleted,
 * never resumed automatically): sending more would turn a temporary limit into a ban.
 */
export async function pauseCampaignsWhileRestricted(client: SupabaseClient, inbox: OrkesioInbox, instanceId: string) {
  const data = await callOrkesio<unknown>(inbox, { path: "/sender/listfolders", query: { status: "Active" } });
  const folders = (Array.isArray(data) ? data : Array.isArray((data as { folders?: unknown })?.folders) ? (data as { folders: unknown[] }).folders : [])
    .filter((folder): folder is { id: string; status?: string } => Boolean(folder && typeof folder === "object" && typeof (folder as { id?: unknown }).id === "string"));
  const paused: string[] = [];
  for (const folder of folders) {
    if (folder.status !== "sending" && folder.status !== "scheduled") continue;
    await callOrkesio(inbox, { method: "POST", path: "/sender/edit", body: { folder_id: folder.id, action: "stop" } });
    paused.push(folder.id);
  }
  if (!paused.length) return { paused: 0 };
  const { data: row } = await client.from("whatsapp_instances").select("metadata").eq("id", instanceId).maybeSingle<{ metadata: Record<string, unknown> | null }>();
  const metadata = row?.metadata ?? {};
  const previous = Array.isArray(metadata.orkesio_paused_campaigns) ? metadata.orkesio_paused_campaigns : [];
  await client.from("whatsapp_instances").update({
    metadata: { ...metadata, orkesio_paused_campaigns: [...previous, ...paused.map((id) => ({ id, pausedAt: new Date().toISOString(), reason: "restriction" }))].slice(-50) },
  }).eq("id", instanceId);
  return { paused: paused.length };
}
