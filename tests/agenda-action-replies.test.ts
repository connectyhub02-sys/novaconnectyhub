import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const sent: Array<{ number: string; text: string }> = [];
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({
  fetchWhatsappOutbound: vi.fn(async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)) as { number: string; text: string });
    return Response.json({ messageid: `msg-${sent.length}` });
  }),
}));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://uazapi.test" }) }));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "instance-token" }));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: async () => ({ allowed: true }) }));
vi.mock("@/lib/gemini/credentials", () => ({ loadGeminiCredentials: async () => ({ apiKey: "key", model: "gemini-test" }) }));
vi.mock("@/lib/billing/gemini-metering", () => ({ meterGeminiGenerationUsage: vi.fn(async () => ({})) }));
vi.mock("@/lib/whatsapp/conversation-sender", () => ({
  resolveConversationSender: async () => ({ conversation: { id: "lead-chat" }, whatsappInstanceId: "inst" }),
}));
const applyAgendaAction = vi.fn();
vi.mock("../src/lib/automations/agenda-notifications", () => ({ applyAgendaAction: (...args: unknown[]) => applyAgendaAction(...args) }));

import { commerceDatabase } from "./helpers/commerce-database";
import { handleAgendaActionReply, readAgendaActionToken } from "../src/lib/automations/agenda-action-replies";

const token = "11111111-2222-3333-4444-555555555555";
const owner = "5547999990000";
const lead = "5547988887777";
const context = {
  b: { id: "booking", organization_id: "org", lead_id: "lead", conversation_id: "lead-chat", agent_id: "agent", starts_at: "2026-12-10T13:00:00.000Z", appointment_context: { item_title: "Visita ao apartamento" } },
  lead: { id: "lead", display_name: "Marcos Lima", phone_number: lead, status: "active", metadata: {} },
  resource: { name: "Corretora Ana", service_name: "Visita" },
  settings: { enabled: true, timezone: "America/Sao_Paulo" },
  agent: null, responsibles: [{ phone: owner }],
};
const applied = (action: string, actor: "responsible" | "lead") => ({
  ok: true, action, actor, phone: actor === "responsible" ? owner : lead, booking: { ...context.b, version: 3 }, context, fallback: "texto fixo",
});

function database() {
  return commerceDatabase({
    whatsapp_instances: [{ id: "inst", organization_id: "org", instance_token_encrypted: "enc" }],
    agent_registry: [{ id: "agent", organization_id: "org", name: "Agente", persona_name: "Bia", model_id: null }],
    organizations: [{ id: "org", name: "Imobiliária Teste" }],
    conversation_messages: [], customer_agenda_notices: [],
    customer_agenda_offers: [{ organization_id: "org", conversation_id: "lead-chat", replace_booking_id: "booking", expires_at: "2026-12-07T00:00:00.000Z" }],
  });
}
const tap = (db: ReturnType<typeof database>, phone: string) => handleAgendaActionReply(db.client as never, {
  organizationId: "org", instanceId: "inst", phone, text: "Confirmar", payload: { message: { buttonOrListid: `agenda-action:${token}` } },
});

let geminiText = "Marcos, sua visita de quinta às 10h está confirmada!";
beforeEach(() => {
  sent.length = 0;
  applyAgendaAction.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: geminiText }] } }] })));
});
afterEach(() => vi.unstubAllGlobals());

describe("agenda buttons", () => {
  it("reads only the tapped button, never one quoted from the original message", () => {
    expect(readAgendaActionToken({ message: { buttonOrListid: `agenda-action:${token}` } }, "Confirmar")).toBe(token);
    expect(readAgendaActionToken({ message: { quoted: { choices: [`Cancelar|agenda-action:${token}`] } } }, "ok")).toBeNull();
    expect(readAgendaActionToken({}, "bom dia")).toBeNull();
  });

  it("responsible confirms: the agent tells the customer, the notice is saved and the responsible gets a confirmation", async () => {
    applyAgendaAction.mockResolvedValue(applied("confirm", "responsible"));
    const db = database();
    expect(await tap(db, owner)).toBe(true);
    expect(sent[0]).toMatchObject({ number: lead, text: geminiText });
    expect(sent[1]).toMatchObject({ number: owner, text: "✓ Marcos avisado(a): agendamento confirmado." });
    expect(db.tables.conversation_messages[0]).toMatchObject({ conversation_id: "lead-chat", text_content: geminiText, payload: { author_type: "ai", agenda_action: "confirm" } });
    // The responsible who tapped does not also get the agenda's own "confirmed" notice.
    expect(db.tables.customer_agenda_notices).toMatchObject([{ audience: "responsible", kind: "event:confirm", status: "skipped", booking_version: 3 }]);
  });

  it("responsible cancels: plain notice if the agent's wording fails, and the customer does not get a second cancel message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    applyAgendaAction.mockResolvedValue(applied("cancel", "responsible"));
    const db = database();
    await tap(db, owner);
    expect(sent[0].text).toContain("precisamos cancelar seu horário de Visita ao apartamento");
    expect(db.tables.customer_agenda_notices).toEqual(expect.arrayContaining([
      expect.objectContaining({ audience: "lead", kind: "event:cancel", status: "sent", recipient_phone: lead }),
    ]));
    expect(sent[1]).toMatchObject({ number: owner, text: "✓ Agendamento cancelado e Marcos avisado(a)." });
  });

  it("responsible asks to reschedule: the agent asks the customer and the replacement stays open for a day", async () => {
    geminiText = "Marcos, vamos precisar remarcar sua visita. Qual dia e horário ficam melhores?";
    applyAgendaAction.mockResolvedValue(applied("reschedule", "responsible"));
    const db = database();
    await tap(db, owner);
    expect(sent[0]).toMatchObject({ number: lead, text: geminiText });
    expect(Date.parse(String(db.tables.customer_agenda_offers[0].expires_at))).toBeGreaterThan(Date.now() + 23 * 3600000);
    expect(sent[1].text).toContain("Pedi a Marcos um novo horário");
    geminiText = "Marcos, sua visita de quinta às 10h está confirmada!";
  });

  it("a completed appointment only answers the responsible", async () => {
    applyAgendaAction.mockResolvedValue(applied("complete", "responsible"));
    const db = database();
    await tap(db, owner);
    expect(sent).toEqual([expect.objectContaining({ number: owner, text: "✓ Atendimento registrado como realizado." })]);
  });

  it("the customer's own button is answered by the agent, not by a fixed text", async () => {
    geminiText = "Perfeito, Marcos! Te espero quinta às 10h.";
    applyAgendaAction.mockResolvedValue(applied("confirm", "lead"));
    const db = database();
    await tap(db, lead);
    expect(sent).toEqual([expect.objectContaining({ number: lead, text: geminiText })]);
    expect(db.tables.conversation_messages[0]).toMatchObject({ payload: { agenda_actor: "lead" } });
    geminiText = "Marcos, sua visita de quinta às 10h está confirmada!";
  });

  it("an expired or foreign button gets the system's explanation", async () => {
    applyAgendaAction.mockResolvedValue({ ok: false, message: "Esse botão não está disponível para este contato." });
    const db = database();
    expect(await tap(db, "5511900000000")).toBe(true);
    expect(sent).toEqual([expect.objectContaining({ number: "5511900000000", text: "Esse botão não está disponível para este contato." })]);
  });
});
