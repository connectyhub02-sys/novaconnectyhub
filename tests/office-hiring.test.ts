import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { hireOfficeAgent } from "@/lib/admin/office-hiring";

function database() {
  const inserted: Record<string, unknown>[] = [];
  const client = { from() {
    let row: Record<string, unknown> | null = null;
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "contains", "neq"]) q[m] = () => q;
    q.order = async () => ({ data: [], error: null });
    q.maybeSingle = async () => ({ data: null, error: null });
    q.insert = (value: Record<string, unknown>) => { row = { id: "1", created_at: "2026-12-21", ...value }; inserted.push(row); return q; };
    q.single = async () => ({ data: row, error: null });
    return q;
  } } as unknown as SupabaseClient;
  return { client, inserted };
}
const admin = { origin: "admin" } as const;

describe("Contratação em Nosso escritório", () => {
  it("contrata pela função, sem exigir formação, e começa em configuração", async () => {
    const db = database();
    const result = await hireOfficeAgent(db.client, { sector: "ads", name: "Bia", skills: ["meta"] }, admin);
    expect(result).toMatchObject({ repeated: false, agent: { role: "Gestor de Meta Ads", status: "draft" } });
    expect(db.inserted).toHaveLength(1);
  });
  it("recusa sem função, com função inexistente e uma segunda coordenação", async () => {
    const db = database();
    for (const input of [{ sector: "ads" }, { sector: "ads", skills: ["nada"] }, { sector: "ads", skills: ["coordination"] }, { sector: "management", newSkill: "Coordenar" }]) {
      expect(await hireOfficeAgent(db.client, { name: "Bia", ...input }, admin)).toHaveProperty("error");
    }
    expect(db.inserted).toHaveLength(0);
  });
});
