import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { OrkesioError, parseOrkesioError } from "./errors";

export { OrkesioError } from "./errors";

export type OrkesioMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type OrkesioInbox = {
  baseUrl: string;
  token: string;
  inboxId: string;
};

export type OrkesioRequest = {
  method?: OrkesioMethod;
  path: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  timeoutMs?: number;
  /** One automatic repeat for rate_limited/unavailable, honoring Retry-After up to 5 s. Default true for GET only. */
  retry?: boolean;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Calls an Orkesio inbox route (`token` + `inboxid` headers) and returns the parsed JSON.
 * Throws OrkesioError with the provider's code; restriction codes are never repeated.
 */
export async function callOrkesio<T = unknown>(inbox: OrkesioInbox, request: OrkesioRequest): Promise<T> {
  const method = request.method ?? "GET";
  const allowRetry = request.retry ?? method === "GET";
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await callOnce<T>(inbox, { ...request, method });
    } catch (error) {
      if (!(error instanceof OrkesioError) || !allowRetry || attempt > 0 || !error.retryable) throw error;
      await sleep(Math.min(5, error.retryAfterSeconds ?? 1) * 1000);
    }
  }
}

async function callOnce<T>(inbox: OrkesioInbox, request: OrkesioRequest & { method: OrkesioMethod }): Promise<T> {
  const url = new URL(`${inbox.baseUrl}${request.path}`);
  for (const [key, value] of Object.entries(request.query ?? {})) {
    if (value !== null && value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  const headers: Record<string, string> = { Accept: "application/json", token: inbox.token, inboxid: inbox.inboxId };
  const body = request.method !== "GET" && request.body !== undefined ? JSON.stringify(request.body) : undefined;
  if (body) headers["Content-Type"] = "application/json";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 15000);
  let response: Response;
  try {
    response = await fetch(url, { method: request.method, headers, body, cache: "no-store", signal: controller.signal });
  } catch (error) {
    throw new OrkesioError({
      status: 503,
      code: "unavailable",
      message: error instanceof Error && error.name === "AbortError" ? "O Orkesio não respondeu a tempo." : "Não foi possível falar com o Orkesio.",
    });
  } finally {
    clearTimeout(timeout);
  }
  const text = await response.text().catch(() => "");
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // keep raw text
  }
  if (!response.ok) throw parseOrkesioError(response.status, data, response.headers.get("retry-after"));
  return data as T;
}

type InstanceRow = { id: string; provider_instance_id: string | null; instance_token_encrypted: string | null };

/** Builds the Orkesio inbox context of one of our WhatsApp numbers. */
export async function loadOrkesioInbox(client: SupabaseClient, instanceId: string, organizationId?: string): Promise<OrkesioInbox> {
  let query = client.from("whatsapp_instances").select("id, provider_instance_id, instance_token_encrypted").eq("id", instanceId);
  if (organizationId) query = query.eq("organization_id", organizationId);
  const { data, error } = await query.maybeSingle<InstanceRow>();
  if (error) throw new OrkesioError({ status: 500, code: "unavailable", message: error.message });
  if (!data?.instance_token_encrypted) {
    throw new OrkesioError({ status: 404, code: "not_found", message: "Número sem credencial segura do WhatsApp." });
  }
  const credentials = await loadUazapiCredentials(client);
  const token = decryptCredentialValue(data.instance_token_encrypted);
  return inboxFromToken(credentials.baseUrl, token, data.provider_instance_id);
}

/** Uses the stored inbox id, or asks the server which inbox the token belongs to. */
export async function inboxFromToken(baseUrl: string, token: string, inboxId: string | null): Promise<OrkesioInbox> {
  if (inboxId) return { baseUrl, token, inboxId };
  const response = await fetch(`${baseUrl}/access/me`, { headers: { Accept: "application/json", token }, cache: "no-store" });
  const data = await response.json().catch(() => null) as { inbox_id?: string; inboxes?: Array<{ inbox_id?: string }> } | null;
  const resolved = data?.inbox_id ?? data?.inboxes?.[0]?.inbox_id ?? null;
  if (!response.ok || !resolved) {
    throw parseOrkesioError(response.status || 404, data, null);
  }
  return { baseUrl, token, inboxId: resolved };
}
