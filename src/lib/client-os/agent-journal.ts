import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { skills } from "./team";

export type JournalEntry = { id: string; roleId: string; kind: string; summary: string; createdAt: string };

const roleNames = new Map(skills.map((s) => [s.id, s.specialist]));

/**
 * Writes what an agent did in the company's shared memory. Best effort: a failure here never
 * breaks the work itself. dedupeKey keeps retries from writing the same fact twice.
 */
export async function recordAgentWork(client: SupabaseClient, input: {
  organizationId: string; roleId: string; kind: string; summary: string; ref?: Record<string, unknown>; dedupeKey?: string;
}) {
  const summary = input.summary.replace(/\s+/g, " ").trim().slice(0, 500);
  if (summary.length < 3) return;
  try {
    await client.from("company_agent_journal").upsert({
      organization_id: input.organizationId, role_id: input.roleId, kind: input.kind, summary,
      ref: input.ref ?? {}, dedupe_key: input.dedupeKey ?? null,
    }, { onConflict: "organization_id,dedupe_key", ignoreDuplicates: true });
  } catch {
    // The shared memory is a complement; the agent's own records remain the source of truth.
  }
}

export async function companyJournal(client: SupabaseClient, organizationId: string, limit = 40): Promise<JournalEntry[]> {
  const { data } = await client.from("company_agent_journal").select("id,role_id,kind,summary,created_at")
    .eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(limit);
  return (data ?? []).map((row) => ({ id: String(row.id), roleId: String(row.role_id), kind: String(row.kind), summary: String(row.summary), createdAt: String(row.created_at) }));
}

const cache = new Map<string, { at: number; lines: string[] }>();

/** Recent work of the rest of the team, so each agent knows what the others did. */
export async function teamJournalLines(client: SupabaseClient, organizationId: string, exceptRole?: string, limit = 8): Promise<string[]> {
  const key = `${organizationId}:${exceptRole ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.lines;
  const entries = (await companyJournal(client, organizationId, limit + 6).catch(() => [])).filter((e) => e.roleId !== exceptRole).slice(0, limit);
  const lines = entries.length ? [
    "Trabalho recente da equipe da empresa (memória compartilhada; use como contexto, não repita ao cliente sem necessidade):",
    ...entries.map((e) => `- ${new Date(e.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · ${roleNames.get(e.roleId) ?? e.roleId}: ${e.summary}`),
  ] : [];
  cache.set(key, { at: Date.now(), lines });
  return lines;
}
