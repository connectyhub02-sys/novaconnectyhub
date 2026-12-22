import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { internalDepartments } from "@/lib/admin/operation-model";
import { skills } from "@/lib/client-os/team";

/** A seat in Nosso escritório: a platform agent created from skills, coordinated by Max. */
export type OfficeAgent = { id: string; name: string; role: string; sector: string; skills: string[]; newSkill: string | null;
  status: string; hiredBy: string; hiredAt: string };

export type HireInput = { sector: string; name: string; role?: string; skills?: string[]; newSkill?: string; receiptId?: string };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const text = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
const slug = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "agente";

function toAgent(row: Record<string, unknown>): OfficeAgent {
  const meta = (row.metadata ?? {}) as Record<string, unknown>;
  return { id: String(row.id), name: String(row.name), role: String(row.role_title ?? ""), sector: String(row.sector_code),
    skills: Array.isArray(meta.skills) ? meta.skills.filter((s): s is string => typeof s === "string") : [],
    newSkill: typeof meta.new_skill === "string" ? meta.new_skill : null, status: String(row.status),
    hiredBy: meta.hired_by === "max" ? "Max" : "Administrador", hiredAt: String(row.created_at) };
}

export async function listOfficeAgents(client: SupabaseClient) {
  const { data, error } = await client.from("agent_registry").select("id,name,role_title,sector_code,status,metadata,created_at")
    .eq("scope", "platform").is("organization_id", null).contains("metadata", { office_hire: true })
    .neq("status", "archived").order("created_at");
  if (error) throw new Error("Não foi possível consultar a equipe do escritório.");
  return (data ?? []).map(toAgent);
}

/** Validates the order, respects the seats of the sector and is idempotent by receiptId. */
export async function hireOfficeAgent(client: SupabaseClient, input: HireInput, by: { userId?: string | null; origin: "max" | "admin" }) {
  const department = internalDepartments.find(d => d.id === input.sector);
  if (!department) return { error: "Setor inexistente. Use um dos 13 setores de Nosso escritório." } as const;
  const name = text(input.name, 80);
  if (name.length < 2) return { error: "Informe o nome do agente." } as const;
  const chosen = [...new Set((input.skills ?? []).filter(s => typeof s === "string"))];
  if (department.id === "management" || chosen.includes("coordination")) return { error: "A coordenação da equipe já é do Max." } as const;
  const unknown = chosen.filter(id => !skills.some(s => s.id === id));
  if (unknown.length) return { error: "Skill inexistente: " + unknown.join(", ") + ". Consulte a Central de skills." } as const;
  const newSkill = text(input.newSkill, 160);
  if (!chosen.length && !newSkill) return { error: "Escolha a função que o agente vai ter." } as const;
  const receipt = input.receiptId && uuid.test(input.receiptId) ? input.receiptId : null;
  if (receipt) {
    const prior = await client.from("agent_registry").select("id,name,role_title,sector_code,status,metadata,created_at")
      .eq("scope", "platform").contains("metadata", { hire_receipt: receipt }).maybeSingle();
    if (prior.data) return { agent: toAgent(prior.data), repeated: true } as const;
  }
  const current = await listOfficeAgents(client);
  const used = current.filter(a => a.sector === department.id).length;
  if (used >= department.capacity) return { error: `${department.name} está com as ${department.capacity} posições ocupadas. Desligue um agente ou escolha outro setor.` } as const;
  const role = text(input.role, 80) || skills.find(s => s.id === chosen[0])?.specialist || newSkill.slice(0, 80);
  const { data, error } = await client.from("agent_registry").insert({
    scope: "platform", organization_id: null, sector_code: department.id, sector_name: department.name,
    agent_code: `escritorio-${department.id}-${slug(name)}-${randomUUID().slice(0, 8)}`,
    name, role_title: role, description: newSkill || null, status: "draft", requires_human_approval: true,
    created_by: by.userId ?? null,
    metadata: { office_hire: true, skills: chosen, new_skill: newSkill || null, floor: department.floor,
      hired_by: by.origin, hire_receipt: receipt, coordinator: "max" },
  }).select("id,name,role_title,sector_code,status,metadata,created_at").single();
  if (error || !data) return { error: "Não foi possível contratar agora. Nada foi criado." } as const;
  return { agent: toAgent(data), repeated: false } as const;
}

/** Dismissal archives the seat. History and runs stay. */
export async function dismissOfficeAgent(client: SupabaseClient, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const { data } = await client.from("agent_registry").update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("id", id).eq("scope", "platform").contains("metadata", { office_hire: true }).select("id").maybeSingle();
  return !!data;
}
