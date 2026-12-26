import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { callOrkesio, loadOrkesioInbox, OrkesioError, type OrkesioInbox } from "./client";
import { readActiveRestriction } from "./restriction";

export type OrgNumber = { id: string; name: string; phone: string | null; connected: boolean; ban: { until: string | null } | null; restriction: { code: string; until: string | null } | null };

export type BusinessProfile = {
  description: string | null;
  address: string | null;
  email: string | null;
  websites: string[];
  categories: Array<{ id: string; name: string }>;
  businessHours: { timezone?: string; days?: Array<{ day: string; mode: string; open_time?: string; close_time?: string }> } | null;
};

export type QuickReply = { id: string; shortcut: string; text: string | null; type: string; onWhatsapp: boolean };

export type InboxProtection = {
  mode: string | null;
  effectiveMode: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  lastTestError: boolean;
};

export type InboxLimits = {
  canStartChats: boolean | null;
  restriction: { code: string; message: string | null; until: string | null } | null;
  quota: { used: number | null; total: number | null; resetsAt: string | null } | null;
};

export type BusinessOverview = {
  number: OrgNumber;
  profile: BusinessProfile | null;
  profileError: string | null;
  /** False only when WhatsApp says this is an ordinary number. */
  business: boolean;
  replies: QuickReply[];
  blocks: string[];
  protection: InboxProtection | null;
  limits: InboxLimits | null;
};

const rec = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

export async function listOrganizationNumbers(client: SupabaseClient, organizationId: string): Promise<OrgNumber[]> {
  const { data, error } = await client
    .from("whatsapp_instances")
    .select("id, display_name, phone_number, status, metadata")
    .eq("organization_id", organizationId)
    .not("instance_token_encrypted", "is", null)
    .neq("status", "archived")
    .order("created_at");
  if (error || !data) throw new Error("Não foi possível carregar os números do WhatsApp.");
  return data.map((row) => ({
    id: row.id as string,
    name: (row.display_name as string | null) ?? "WhatsApp",
    phone: (row.phone_number as string | null) ?? null,
    connected: row.status === "connected",
    ban: readBan(row.metadata),
    restriction: (() => {
      const active = readActiveRestriction(row.metadata);
      return active ? { code: active.code, until: active.until } : null;
    })(),
  }));
}

function readBan(metadata: unknown) {
  const status = rec(rec(metadata)?.orkesio_inbox_status);
  if (status?.reason !== "banned") return null;
  const until = str(status.bannedUntil);
  if (until && Date.parse(until) < Date.now()) return null;
  return { until };
}

export function readBusinessProfile(value: unknown): BusinessProfile {
  const data = rec(value) ?? {};
  return {
    description: str(data.description),
    address: str(data.address),
    email: str(data.email),
    websites: Array.isArray(data.websites) ? data.websites.filter((item): item is string => typeof item === "string") : [],
    categories: Array.isArray(data.categories)
      ? data.categories.map(rec).filter(Boolean).map((item) => ({ id: String(item!.id ?? ""), name: str(item!.name) ?? "" })).filter((item) => item.id)
      : [],
    businessHours: rec(data.business_hours) as BusinessProfile["businessHours"],
  };
}

export function readQuickReplies(value: unknown): QuickReply[] {
  const list = Array.isArray(rec(value)?.replies) ? (rec(value)!.replies as unknown[]) : [];
  return list.map(rec).filter(Boolean).map((item) => {
    const message = rec(item!.message) ?? {};
    return {
      id: String(item!.id ?? ""),
      shortcut: str(item!.shortcut) ?? "",
      text: str(message.text),
      type: str(message.type) ?? "text",
      onWhatsapp: item!.on_whatsapp === true,
    };
  }).filter((item) => item.id && item.shortcut);
}

export function readLimits(value: unknown): InboxLimits {
  const data = rec(value) ?? {};
  const restriction = rec(data.restriction);
  const quota = rec(data.quota);
  return {
    canStartChats: typeof data.can_start_chats === "boolean" ? data.can_start_chats : null,
    restriction: restriction && str(restriction.code)
      ? { code: str(restriction.code)!, message: str(restriction.message), until: str(restriction.until) }
      : null,
    quota: quota
      ? { used: typeof quota.used === "number" ? quota.used : null, total: typeof quota.total === "number" ? quota.total : null, resetsAt: str(quota.resets_at) }
      : null,
  };
}

export function readProtection(value: unknown): InboxProtection {
  const data = rec(value) ?? {};
  return {
    mode: str(data.mode),
    effectiveMode: str(data.effective_mode),
    country: str(data.country),
    state: str(data.state),
    city: str(data.city),
    lastTestError: Boolean(data.last_test_error),
  };
}

const errorText = (error: unknown) => {
  if (error instanceof OrkesioError) {
    if (error.status === 404 || error.code === "not_admin") return "Este número não é uma conta WhatsApp Business.";
    if (error.code === "disconnected") return "Número desconectado. Conecte o WhatsApp para editar.";
    return error.message;
  }
  return "Não foi possível falar com o WhatsApp agora.";
};

export async function loadBusinessOverview(client: SupabaseClient, organizationId: string, number: OrgNumber): Promise<BusinessOverview> {
  const inbox = await loadOrkesioInbox(client, number.id, organizationId);
  const [profile, replies, blocks, protection, limits] = await Promise.allSettled([
    callOrkesio(inbox, { path: "/business-profiles/me" }),
    callOrkesio(inbox, { path: "/replies", query: { limit: 200 } }),
    callOrkesio<{ blocks?: string[] }>(inbox, { path: "/blocks" }),
    callOrkesio(inbox, { path: "/inbox/proxy" }),
    callOrkesio(inbox, { path: "/inbox/limits" }),
  ]);
  return {
    number,
    profile: profile.status === "fulfilled" ? readBusinessProfile(profile.value) : null,
    business: !(profile.status === "rejected" && profile.reason instanceof OrkesioError && (profile.reason.status === 404 || profile.reason.code === "not_admin")),
    profileError: profile.status === "rejected" ? errorText(profile.reason) : null,
    replies: replies.status === "fulfilled" ? readQuickReplies(replies.value) : [],
    blocks: blocks.status === "fulfilled" ? (blocks.value.blocks ?? []) : [],
    protection: protection.status === "fulfilled" ? readProtection(protection.value) : null,
    limits: limits.status === "fulfilled" ? readLimits(limits.value) : null,
  };
}

/** Reads the protected inbox of an organization's number, refusing numbers of other organizations. */
export async function inboxForOrganization(client: SupabaseClient, organizationId: string, instanceId: string): Promise<OrkesioInbox> {
  return loadOrkesioInbox(client, instanceId, organizationId);
}

export async function listProxyCities(baseUrl: string, state?: string | null) {
  const url = new URL(`${baseUrl}/proxy-regions/cities`);
  url.searchParams.set("country", "br");
  if (state) url.searchParams.set("state", state);
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) return [];
  const data = await response.json().catch(() => null) as { cities?: Array<{ value: string; label: string; state?: string; state_label?: string }> } | null;
  return data?.cities ?? [];
}

export function toWhatsappContactId(phoneOrJid: string) {
  const value = phoneOrJid.trim();
  if (value.includes("@")) return value;
  const digits = value.replace(/\D/g, "");
  return digits ? `${digits}@s.whatsapp.net` : "";
}
