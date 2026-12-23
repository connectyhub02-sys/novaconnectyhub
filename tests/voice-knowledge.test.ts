import { expect, it, vi } from "vitest";
import { loadVoiceKnowledge, spokenKnowledge } from "../src/lib/voice-pilot/brief";
import { commerceDatabase } from "./helpers/commerce-database";
vi.mock("server-only", () => ({}));

const file = (over: object) => ({ id: Math.random().toString(), importance: 1, created_at: "2026-12-23", tags: ["knowledge_base"], metadata: {}, organization_id: null, ...over });
const rows = [
  file({ scope: "platform", memory_type: "knowledge_file", title: "Manual", content: "Menu > Agente", metadata: { admin_whatsapp: true, sector_id: "setor" } }),
  file({ scope: "organization", organization_id: "a", title: "Loja A", content: "Abre às 9h" }),
  file({ scope: "organization", organization_id: "b", title: "Loja B", content: "Segredo da B" }),
];
it("a voz recebe só a base da própria empresa", async () => {
  const { client } = commerceDatabase({ intelligence_memory: rows, platform_products: [] }) as never as { client: never };
  const text = await loadVoiceKnowledge(client, "a", {});
  expect(text).toContain("Abre às 9h");
  expect(text).not.toMatch(/Segredo|Menu/);
});
it("sem resposta na base, não inventa nem fica em silêncio", () => {
  expect(spokenKnowledge("Atenda bem", "Manual")).toMatch(/sem ficar em silêncio e sem inventar[\s\S]*Atenda bem[\s\S]*Manual/);
  expect(spokenKnowledge("", "")).toBe("");
});
