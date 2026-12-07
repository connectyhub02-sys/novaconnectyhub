import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { scenario, type Row } from "./helpers/order-revision-scenario";

const source = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8");
const reply = (parts: Row[]) => ({ candidates: [{ finishReason: "STOP", content: { role: "model", parts } }] });
const toolInput = (t: ReturnType<typeof scenario>, userText: string, humanHandoffTool: boolean) => ({
  systemInstruction: "Você é o agente de teste.", credentials: { apiKey: "not-real", model: "gemini-test" }, agent: { id: "agent", name: "Agente", model_id: "gemini-test" },
  behavior: { proactiveFollowUp: false }, messages: t.ctx.messages, userText, client: t.db.client, context: t.ctx, scope: { kind: "cart" },
  token: "fake", phone: "5500000000000", latestInbound: t.ctx.messages.at(-1), humanHandoffTool,
});

describe("the agent decides when a person takes over (chamar_responsavel)", () => {
  it("offers the tool only when enabled and returns the decision with the agent's own reply", async () => {
    const t = scenario();
    t.ctx.instance.metadata = { order_tools: true, order_tools_v2: true };
    t.ctx.messages.push(t.message("inbound", "quero falar com o dono da pizzaria, a pizza chegou fria"));
    t.modelReplies.push(
      reply([{ functionCall: { name: "chamar_responsavel", args: { motivo: "Reclamação: pizza chegou fria", resumo: "Cliente quer falar com o dono sobre pizza fria." } } }]),
      reply([{ text: "Poxa, sinto muito! Já chamei o responsável, ele segue com você por aqui." }]),
    );
    const result = await t.call<Promise<{ response: { text: string; humanHandoff: Row | null }; calls: Row[] }>>("runOrderToolTurn",
      toolInput(t, "quero falar com o dono da pizzaria, a pizza chegou fria", true));
    const declared = (t.modelRequests[0].tools as Array<{ functionDeclarations: Array<{ name: string }> }>)[0].functionDeclarations.map(tool => tool.name);
    expect(declared).toContain("chamar_responsavel");
    expect(result.response.humanHandoff).toEqual({ motivo: "Reclamação: pizza chegou fria", resumo: "Cliente quer falar com o dono sobre pizza fria." });
    expect(result.response.text).toBe("Poxa, sinto muito! Já chamei o responsável, ele segue com você por aqui.");
    expect(result.calls).toEqual([{ name: "chamar_responsavel", ok: true }]);
    // The model is told the responsible was called before it writes the reply.
    const answered = (t.modelRequests[1].contents as Array<{ parts: Row[] }>).at(-1)!.parts[0] as { functionResponse: { name: string; response: { ok: boolean } } };
    expect(answered.functionResponse).toMatchObject({ name: "chamar_responsavel", response: { ok: true } });
  });

  it("is not offered without the flag", async () => {
    const t = scenario();
    t.ctx.instance.metadata = { order_tools: true };
    t.ctx.messages.push(t.message("inbound", "oi"));
    t.modelReplies.push(reply([{ text: "Oi! Como posso ajudar?" }]));
    const result = await t.call<Promise<{ response: { humanHandoff: Row | null } }>>("runOrderToolTurn", toolInput(t, "oi", false));
    const declared = (t.modelRequests[0].tools as Array<{ functionDeclarations: Array<{ name: string }> }>)[0].functionDeclarations.map(tool => tool.name);
    expect(declared).not.toContain("chamar_responsavel");
    expect(result.response.humanHandoff ?? null).toBeNull();
  });

  it("lets the agent decide before any phrase list, keeps the list only as a safety net and acts after the reply", () => {
    const run = source.slice(source.indexOf("const handoffByTool ="), source.indexOf("const humanHandoffOutcome ="));
    expect(run).toContain("!handoffByTool\n      ? await detectHumanHandoffIntent");
    expect(run).toContain("if (keywordHandoff && !(error instanceof StaleWhatsappRunError)");
    // Pause and notification happen only after the agent's own reply went out.
    const afterSend = source.slice(source.indexOf("for (const message of outbound) {\n      if (!message.persisted)"), source.indexOf("const humanHandoffOutcome =") + 400);
    expect(afterSend).toContain("applyLeadHumanHandoff({ client, context, latestInbound");
  });

  it("drops the fixed 'never say you forwarded' rule in favour of the tool rule", () => {
    const lines = source.slice(source.indexOf("const humanHandoffToolInstructionLines = ["), source.indexOf("function readHumanHandoffToolArgs"));
    expect(lines).toContain("Você decide quando chamar o responsável humano, com a ferramenta chamar_responsavel");
    expect(lines).toContain("Sem essa confirmação, nunca diga que avisou");
    expect(source).toContain('{ key: "handoff", lines: input.humanHandoffTool ? humanHandoffToolInstructionLines : [');
  });

  it("keeps the decision through a retried run", () => {
    const t = scenario();
    const cached = t.call<{ humanHandoff: Row | null }>("readCachedRunResponse" as never, {
      runtime_response_text: "Chamei o responsável.", runtime_response_human_handoff: { motivo: "Cliente pediu o dono", resumo: null },
    });
    expect(cached.humanHandoff).toEqual({ motivo: "Cliente pediu o dono", resumo: null });
  });
});
