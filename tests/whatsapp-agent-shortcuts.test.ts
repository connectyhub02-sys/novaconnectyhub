import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";
import { commerceDatabase } from "./helpers/commerce-database";
import { conversationEndingAction } from "../src/lib/whatsapp/conversation-ending";
import * as companyLocations from "../src/lib/company-locations/shared";

const source = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8").replace(/\r\n/g, "\n");

function endingSetup(lead: Record<string, unknown> | null) {
  const first = { id: "latest", direction: "inbound", text_content: "Obrigado, tchau!", conversation_id: "conversation", occurred_at: "2026-09-11T12:00:00Z" };
  const db = commerceDatabase({ agent_runs: [{ id: "run", metadata: {} }], conversations: [{ id: "conversation" }], conversation_messages: [first], leads: lead ? [{ ...lead, organization_id: "org" }] : [] });
  const fetch = vi.fn(async () => new Response(JSON.stringify({ id: "sent" }), { status: 200 }));
  const runtime = runtimeHarness({}, { fetch });
  const context = { run: { id: "run" }, organization: { id: "org" }, instance: { id: "instance" }, agent: { id: "agent", name: "Agente" }, lead, messages: [first], conversationId: "conversation", credentials: { baseUrl: "https://provider.test" } };
  return { db, fetch, runtime, context, first };
}

describe("flag v2: fixed shortcuts become the agent's decisions", () => {
  it("lets the agent write the goodbye: nothing is sent by the system, the agent gets what the goodbye must cover", async () => {
    const { db, fetch, runtime, context, first } = endingSetup({ id: "lead", display_name: "Ana", metadata: { birthday_asked_at: "2026-01-01T00:00:00Z" } });
    const result = await runtime<Promise<Record<string, unknown>>>("handleConversationEnding", { client: db.client, context, latestInbound: first, userText: first.text_content, token: "t", phone: "p", agentWrites: true });
    expect(result.agentClosingNote).toContain("o cliente está encerrando a conversa");
    expect(result.agentClosingNote).toContain("não faça pergunta nenhuma");
    expect(result.asksQuestion).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    expect(db.tables.conversation_messages).toHaveLength(1);
  });

  it("asks the agent to request the name when the lead has none", async () => {
    const { db, runtime, context, first } = endingSetup({ id: "lead", display_name: null, metadata: {} });
    const result = await runtime<Promise<Record<string, unknown>>>("handleConversationEnding", { client: db.client, context, latestInbound: first, userText: first.text_content, token: "t", phone: "p", agentWrites: true });
    expect(result.agentClosingNote).toContain("pergunte como pode chamar o cliente");
    expect(result).toMatchObject({ asksQuestion: true, asksName: true });
  });

  it("marks the agent's own goodbye as the closing, so a later courtesy gets silence", async () => {
    const { db, runtime, context, first } = endingSetup({ id: "lead", display_name: "Ana", metadata: {} });
    const goodbye = { id: "goodbye", direction: "outbound", text_content: "Imagina, Ana! Foi um prazer, volte sempre 😊", conversation_id: "conversation", occurred_at: "2026-09-11T12:00:05Z", payload: { agent_run_id: "run" } };
    db.tables.conversation_messages.push(goodbye);
    await runtime<Promise<void>>("markRunReplyAsConversationEnding", db.client, context, first);
    expect(goodbye.payload).toMatchObject({ agent_run_id: "run", runtime_event: { type: "conversation_ending", written_by: "agent" } });
    const thanks = { id: "thanks", direction: "inbound", text_content: "Obrigado!" };
    expect(conversationEndingAction([first, goodbye, thanks], "thanks", "Obrigado!")).toBe("silence");
  });

  it("sends the location card the agent chose, asking which unit when there are several", () => {
    const runtime = runtimeHarness({ "@/lib/company-locations/shared": companyLocations });
    const centro = { label: "Loja Centro", serviceMode: "public_storefront", street: "Rua A", number: "1" };
    const praia = { label: "Loja Praia", serviceMode: "public_storefront", street: "Av. B", number: "2" };
    const target = { location: null as unknown };
    expect(runtime<Record<string, unknown>>("selectCompanyLocationToSend", [centro, praia], {}, target)).toMatchObject({ ok: false, motivo: expect.stringContaining("Loja Centro, Loja Praia") });
    expect(target.location).toBeNull();
    expect(runtime<Record<string, unknown>>("selectCompanyLocationToSend", [centro, praia], { unidade: "praia" }, target)).toMatchObject({ ok: true, unidade: "Loja Praia" });
    expect(target.location).toBe(praia);
    expect(runtime<Record<string, unknown>>("selectCompanyLocationToSend", [centro], {}, target)).toMatchObject({ ok: true, unidade: "Loja Centro" });
  });

  it("skips the phrase shortcuts only on the v2 path and sends the chosen card and menu after the reply", () => {
    expect(source).toContain("const shortcutsByAgent = !isGroupChat && Boolean(context.lead?.id) && orderToolsV2(context);");
    expect(source).toContain("const companyLocationReply = shortcutsByAgent ? null : resolveCompanyLocationReply({");
    expect(source).toContain("const menu = !isGroupChat && latestInbound && !shortcutsByAgent ? await maybeSendSalesCatalogMenu({");
    const afterSend = source.slice(source.indexOf("// The location card the agent chose goes right after its reply"), source.indexOf("if (behavior.qualityMetrics || behavior.cloneRealTestMode) {", source.indexOf("// The location card the agent chose")));
    expect(afterSend).toContain("sendCompanyLocationReply({");
    expect(afterSend).toContain("maybeSendSalesCatalogMenu({ client, context, token, phone, latestInbound, chosenByAgent: true })");
    expect(source).toContain("userText: [userText, agentClosing?.agentClosingNote, ...turnNotes].filter(Boolean).join(");
    expect(source).toContain("&& !humanHandoffOutcome && !agentClosing && !goodbye?.chosen && !stopContact?.chosen) await scheduleProactiveFollowUp(");
  });
});

describe("flag v2: an open order opens the tools in any profession", () => {
  it("lets the profession's journey decide only a new sale, never an order already open", () => {
    const start = source.indexOf("function resolveOrderToolScope(");
    const scope = source.slice(start, source.indexOf("function ", start + 10));
    expect(scope).toContain("if (orderToolsV2(context) ? readRecord(context.run?.metadata)?.isGroupChat === true : !runtimeAllowsCheckout(context)) return null;");
    const cart = source.slice(source.indexOf("function resolveCartToolScope("), source.indexOf("function readCartToolState("));
    expect(cart).toContain("isPaymentRecoverableCheckoutOrder(order)");
    expect(cart).toContain("if (!transactional && !runtimeAllowsCheckout(context)) return null;");
  });
});
