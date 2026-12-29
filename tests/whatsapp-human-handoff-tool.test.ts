import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { scenario, type Row } from "./helpers/order-revision-scenario";

const source = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8").replace(/\r\n/g, "\n");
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
    expect(source).not.toContain("detectHumanHandoffIntent");
    expect(source).not.toContain("buildHumanHandoffText");
    expect(run).toContain("if (keywordHandoff && !(error instanceof StaleWhatsappRunError)");
    // The notification happens only after the agent's own reply went out.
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

describe("agenda tools inside the agent's own turn (flag v2)", () => {
  it("lets the agent check slots and book in one reply, and a confirmed reply is not treated as an invented action", async () => {
    const t = scenario();
    t.ctx.instance.metadata = { order_tools: true, order_tools_v2: true };
    t.ctx.messages.push(t.message("inbound", "pode ser segunda às 13h a limpeza de pele"));
    const executed: Array<[string, Row]> = [];
    const agendaTools = {
      declarations: [{ name: "ver_horarios", description: "x", parameters: { type: "object", properties: {} } }, { name: "agendar_horario", description: "x", parameters: { type: "object", properties: {} } }],
      execute: async (name: string, args: Row) => { executed.push([name, args]); return name === "agendar_horario" ? { ok: true, agendamento: { servico: "Limpeza de pele", quando: "segunda-feira, 16/09, 13:00", local: "Rua de teste, 123" } } : { ok: true, horarios: [{ inicio: "2030-09-16T16:00:00.000Z", quando: "segunda-feira, 16/09, 13:00" }] }; },
    };
    t.modelReplies.push(
      reply([{ functionCall: { name: "ver_horarios", args: { data: "2030-09-16" } } }]),
      reply([{ functionCall: { name: "agendar_horario", args: { inicio: "2030-09-16T13:00:00-03:00" } } }]),
      reply([{ text: "Prontinho, agendamento confirmado para segunda, 16/09, às 13h, na Rua de teste, 123." }]),
    );
    const result = await t.call<Promise<{ response: { text: string }; calls: Row[] }>>("runOrderToolTurn",
      { ...toolInput(t, "pode ser segunda às 13h a limpeza de pele", false), extraTools: agendaTools });
    const declared = (t.modelRequests[0].tools as Array<{ functionDeclarations: Array<{ name: string }> }>)[0].functionDeclarations.map(tool => tool.name);
    expect(declared).toEqual(expect.arrayContaining(["ver_horarios", "agendar_horario"]));
    expect(executed.map(([name]) => name)).toEqual(["ver_horarios", "agendar_horario"]);
    expect(result.calls).toEqual([{ name: "ver_horarios", ok: true }, { name: "agendar_horario", ok: true }]);
    expect(result.response.text).toBe("Prontinho, agendamento confirmado para segunda, 16/09, às 13h, na Rua de teste, 123.");
    expect(t.modelRequests).toHaveLength(3);
  });

  it("keeps what the calendar wrote through a retried run", () => {
    const t = scenario();
    const cached = t.call<{ agendaChange: Row | null }>("readCachedRunResponse" as never, {
      runtime_response_text: "Agendado.", runtime_response_agenda_change: { bookingId: "booking-1", actionUrls: ["https://maps.example/x"] },
    });
    expect(cached.agendaChange).toEqual({ bookingId: "booking-1", actionUrls: ["https://maps.example/x"] });
  });
});
