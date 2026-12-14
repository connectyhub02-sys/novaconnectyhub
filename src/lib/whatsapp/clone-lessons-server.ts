import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeWhatsappCloneMemory, type WhatsappCloneMemory } from "./agent-behavior";

type Json = Record<string, unknown>;
const paidStatuses = ["paid", "in_preparation", "shipped", "delivered"];
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});

export type CloneMemoryOperation = { kind: "discard_lesson"; lessonId: string } | { kind: "clear_legacy" };

/** Changes the agent's learnings without touching the rest of its configuration. */
export async function applyCloneMemoryOperation(client: SupabaseClient, input: { agentId: string; organizationId: string | null; operation: CloneMemoryOperation }) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let read = client.from("agent_registry").select("metadata,updated_at").eq("id", input.agentId);
    read = input.organizationId === null ? read.is("organization_id", null) : read.eq("organization_id", input.organizationId);
    const { data: agent, error } = await read.maybeSingle<{ metadata: Json | null; updated_at: string }>();
    if (error || !agent) throw new Error("Agente não encontrado.");
    const metadata = record(agent.metadata);
    const memory = normalizeWhatsappCloneMemory(metadata.whatsapp_clone_memory);
    let next: WhatsappCloneMemory;
    if (input.operation.kind === "discard_lesson") {
      const lessonId = input.operation.lessonId;
      if (!memory.lessons.some(lesson => lesson.id === lessonId)) throw new Error("Este aprendizado não existe mais. Atualize a página.");
      next = { ...memory, lessons: memory.lessons.map(lesson => lesson.id === lessonId ? { ...lesson, status: "discarded" as const } : lesson) };
    } else {
      next = { ...memory, summary: "", stylePatterns: [], phrasePatterns: [], salesPatterns: [], correctionNotes: [], avoidPatterns: [] };
    }
    let update = client.from("agent_registry").update({ metadata: { ...metadata, whatsapp_clone_memory: { ...next, updatedAt: new Date().toISOString() } } })
      .eq("id", input.agentId).eq("updated_at", agent.updated_at);
    update = input.organizationId === null ? update.is("organization_id", null) : update.eq("organization_id", input.organizationId);
    const { data: saved, error: writeError } = await update.select("id").maybeSingle();
    if (writeError) throw new Error("Não foi possível salvar os aprendizados.");
    if (saved) return;
  }
  throw new Error("O agente acabou de ser atualizado. Tente de novo.");
}

/** A lead reset is a test: whatever the agents learned from that conversation is forgotten. */
export async function forgetCloneLessonsFromLead(client: SupabaseClient, organizationId: string, leadId: string) {
  const { data: agents } = await client.from("agent_registry").select("id,metadata,updated_at").eq("organization_id", organizationId).limit(100);
  for (const agent of agents ?? []) {
    const metadata = record(agent.metadata);
    const memory = normalizeWhatsappCloneMemory(metadata.whatsapp_clone_memory);
    if (!memory.lessons.some(lesson => lesson.leadId === leadId)) continue;
    const next = { ...memory, lessons: memory.lessons.filter(lesson => lesson.leadId !== leadId) };
    await client.from("agent_registry").update({ metadata: { ...metadata, whatsapp_clone_memory: next } })
      .eq("id", agent.id).eq("organization_id", organizationId).eq("updated_at", agent.updated_at);
  }
}

/** The result shown in the panel: did that customer buy from this store after the lesson? */
export async function attachCloneLessonOutcomes(client: SupabaseClient, organizationId: string | null, memory: WhatsappCloneMemory): Promise<WhatsappCloneMemory> {
  if (!organizationId) return memory;
  const leadIds = [...new Set(memory.lessons.map(lesson => lesson.leadId).filter((id): id is string => Boolean(id)))].slice(0, 60);
  if (!leadIds.length) return memory;
  const { data: orders } = await client.from("sales_catalog_orders").select("lead_id,status,total,created_at")
    .eq("organization_id", organizationId).in("lead_id", leadIds).in("status", paidStatuses).order("created_at", { ascending: true }).limit(500);
  return {
    ...memory,
    lessons: memory.lessons.map(lesson => {
      if (!lesson.leadId) return { ...lesson, outcome: null };
      const order = (orders ?? []).find(item => item.lead_id === lesson.leadId && String(item.created_at) >= lesson.at.slice(0, 10));
      return { ...lesson, outcome: { bought: Boolean(order), total: order ? (order.total as string | null) ?? null : null } };
    }),
  };
}
