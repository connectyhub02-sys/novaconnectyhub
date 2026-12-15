import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GatewayHttpError, type GatewayAuthContext } from "@/lib/connectyhub-api/gateway";

/**
 * Admin control of the ConnectyHub MCP (WhatsApp): a platform switch, a per-client block
 * (connectyhub_api_clients.metadata.mcp_disabled) and a log of every call.
 */

let cachedSwitch: { enabled: boolean; at: number } | null = null;

export async function readMcpEnabled(client: SupabaseClient) {
  if (cachedSwitch && Date.now() - cachedSwitch.at < 30_000) return cachedSwitch.enabled;
  const { data, error } = await client.from("connectyhub_mcp_settings").select("enabled").eq("id", true).maybeSingle();
  // An unreadable switch (table missing) keeps the MCP as it was before the control existed: on.
  const enabled = error ? true : data?.enabled !== false;
  cachedSwitch = { enabled, at: Date.now() };
  return enabled;
}

export function mcpDisabledForClient(metadata: unknown) {
  return Boolean(metadata && typeof metadata === "object" && (metadata as Record<string, unknown>).mcp_disabled === true);
}

export async function assertMcpAllowed(auth: GatewayAuthContext) {
  if (!(await readMcpEnabled(auth.client))) {
    throw new GatewayHttpError(403, "mcp_disabled", "O MCP da ConnectyHub está desligado no momento.");
  }
  if (mcpDisabledForClient(auth.apiClient.metadata)) {
    throw new GatewayHttpError(403, "mcp_disabled", "O MCP está desligado para esta conta. Fale com o suporte da ConnectyHub.");
  }
}

export async function recordMcpCall(auth: GatewayAuthContext, call: { method: string; tool?: string | null; ok: boolean; error?: string | null; durationMs: number }) {
  await auth.client.from("connectyhub_mcp_calls").insert({
    client_id: auth.apiClient.id,
    organization_id: auth.apiClient.organization_id,
    api_key_id: auth.apiKey.id,
    method: call.method,
    tool: call.tool ?? null,
    ok: call.ok,
    error: call.error ? call.error.slice(0, 300) : null,
    duration_ms: Math.max(0, Math.round(call.durationMs)),
  }).then(() => undefined, () => undefined);
}

export type McpAdminState = {
  enabled: boolean;
  available: boolean;
  totals: { calls24h: number; calls30d: number; errors30d: number; clients30d: number };
  clients: Array<{ clientId: string; name: string; disabled: boolean; calls30d: number; errors30d: number; lastAt: string | null; sends30d: number }>;
  recent: Array<{ id: number; clientName: string; tool: string | null; method: string; ok: boolean; error: string | null; durationMs: number | null; createdAt: string }>;
};

export async function getMcpAdminState(client: SupabaseClient): Promise<McpAdminState> {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const day = Date.now() - 86400000;
  const [settings, calls, disabled] = await Promise.all([
    client.from("connectyhub_mcp_settings").select("enabled").eq("id", true).maybeSingle(),
    client.from("connectyhub_mcp_calls").select("id, client_id, method, tool, ok, error, duration_ms, created_at")
      .gte("created_at", since).order("created_at", { ascending: false }).limit(5000),
    client.from("connectyhub_api_clients").select("id").eq("metadata->>mcp_disabled", "true"),
  ]);
  const rows = calls.data ?? [];
  const disabledIds = new Set((disabled.data ?? []).map((row) => row.id as string));
  const clientIds = [...new Set([...rows.map((row) => row.client_id as string), ...disabledIds])];
  const names = new Map<string, string>();
  for (let i = 0; i < clientIds.length; i += 100) {
    const { data } = await client.from("connectyhub_api_clients").select("id, name").in("id", clientIds.slice(i, i + 100));
    for (const row of data ?? []) names.set(row.id as string, row.name as string);
  }
  const byClient = new Map<string, McpAdminState["clients"][number]>();
  for (const id of clientIds) {
    byClient.set(id, { clientId: id, name: names.get(id) ?? "Cliente", disabled: disabledIds.has(id), calls30d: 0, errors30d: 0, lastAt: null, sends30d: 0 });
  }
  for (const row of rows) {
    const entry = byClient.get(row.client_id as string)!;
    entry.calls30d += 1;
    if (!row.ok) entry.errors30d += 1;
    if (row.tool === "send_text" && row.ok) entry.sends30d += 1;
    if (!entry.lastAt) entry.lastAt = row.created_at as string;
  }
  return {
    enabled: settings.error ? true : settings.data?.enabled !== false,
    available: !settings.error && !calls.error,
    totals: {
      calls24h: rows.filter((row) => Date.parse(row.created_at as string) >= day).length,
      calls30d: rows.length,
      errors30d: rows.filter((row) => !row.ok).length,
      clients30d: new Set(rows.map((row) => row.client_id)).size,
    },
    clients: [...byClient.values()].sort((a, b) => b.calls30d - a.calls30d || a.name.localeCompare(b.name)),
    recent: rows.slice(0, 50).map((row) => ({
      id: row.id as number,
      clientName: names.get(row.client_id as string) ?? "Cliente",
      tool: (row.tool as string | null) ?? null,
      method: row.method as string,
      ok: row.ok as boolean,
      error: (row.error as string | null) ?? null,
      durationMs: (row.duration_ms as number | null) ?? null,
      createdAt: row.created_at as string,
    })),
  };
}

export async function setMcpEnabled(client: SupabaseClient, enabled: boolean, actorId: string) {
  const { error } = await client.from("connectyhub_mcp_settings")
    .upsert({ id: true, enabled, updated_by: actorId, updated_at: new Date().toISOString() });
  if (error) throw new GatewayHttpError(503, "mcp_control_unavailable", "Não foi possível salvar a chave do MCP.");
  cachedSwitch = null;
}

export async function setMcpClientEnabled(client: SupabaseClient, clientId: string, enabled: boolean, actorId: string) {
  const { data, error } = await client.from("connectyhub_api_clients").select("metadata").eq("id", clientId).maybeSingle();
  if (error || !data) throw new GatewayHttpError(404, "client_not_found", "Cliente não encontrado.");
  const metadata = { ...((data.metadata as Record<string, unknown> | null) ?? {}) };
  if (enabled) delete metadata.mcp_disabled;
  else Object.assign(metadata, { mcp_disabled: true, mcp_disabled_at: new Date().toISOString(), mcp_disabled_by: actorId });
  const saved = await client.from("connectyhub_api_clients").update({ metadata }).eq("id", clientId);
  if (saved.error) throw new GatewayHttpError(503, "mcp_control_unavailable", "Não foi possível salvar.");
}
