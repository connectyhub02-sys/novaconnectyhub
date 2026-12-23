import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";

describe("a simple greeting gets a human greeting back", () => {
  const runtime = runtimeHarness();

  it("recognizes messages that only greet", () => {
    for (const text of ["Oi", "oii", "Boa tarde", "Oi, boa tarde! Tudo bem?", "Olá", "e aí, beleza?", "Bom dia 😊"]) expect([text, runtime<boolean>("isGreetingOnlyMessage", text)]).toEqual([text, true]);
    for (const text of ["Oi, quanto tá a pizza grande?", "Boa noite, quero uma calabresa", "tem cardápio?", ""]) expect([text, runtime<boolean>("isGreetingOnlyMessage", text)]).toEqual([text, false]);
  });

  it("tells the agent to greet back and ask how to help, without qualifying or offering", () => {
    const lines = runtime<string[]>("buildGreetingOnlyInstruction", "Oi").join("\n");
    expect(lines).toContain("pergunte, de forma aberta, como pode ajudar");
    expect(lines).toContain("não faça pergunta de qualificação");
    expect(runtime<string[]>("buildGreetingOnlyInstruction", "quero uma pizza grande")).toEqual([]);
  });

  it("marks the activity example as a question for after the customer says what they want", () => {
    const profile = readFileSync("src/lib/whatsapp/activity-profile.ts", "utf8");
    expect(profile).toContain("Exemplo de pergunta para depois que o cliente disser o que procura (nunca como resposta a um simples cumprimento)");
    expect(profile).not.toContain("`Exemplo de abordagem:");
  });

  const now = Date.parse("2026-12-23T21:36:43Z");
  const row = (id: string, minutesAgo: number, text_content: string, over: object = {}) => ({ id, direction: "inbound", message_type: "Conversation", text_content, payload: null, occurred_at: new Date(now - minutesAgo * 60_000).toISOString(), ...over });
  const missed = "[O cliente acabou de te ligar pelo WhatsApp e você não pôde atender. Responda por mensagem.]";
  const call = { message_type: "call" };

  it("treats 'Oi', 'Tudo bem' and '?' typed one after another as a single greeting", () => {
    const burst = [row("a", 9, "Quer saber mais?", { direction: "outbound" }), row("1", 1, "Oi"), row("2", 1, "Tudo bem"), row("3", 0, "?")];
    expect(runtime<boolean>("isGreetingOnlyMessage", runtime<string>("greetingBurstText", burst, burst[3], "?"))).toBe(true);
    burst[2].text_content = "quanto custa";
    expect(runtime<boolean>("isGreetingOnlyMessage", runtime<string>("greetingBurstText", burst, burst[3], "?"))).toBe(false);
  });

  it("never obeys the instruction of a call missed hours ago", () => {
    const ids = (rows: object[]) => runtime<Array<{ id: string }>>("dropSettledCalls", rows, now).map((message) => message.id);
    expect(ids([row("old", 374, missed, call), row("voice", 95, "[Ligação recebida pelo WhatsApp]", call), row("1", 1, "Oi")])).toEqual(["1"]);
    expect(ids([row("new", 1, missed, call), row("1", 0, "Oi")])).toEqual(["new", "1"]);
    expect(ids([row("overnight", 600, missed, call)])).toEqual(["overnight"]);
    expect(ids([row("new", 2, missed, call), row("r", 1, "Não consigo atender agora", { direction: "outbound" }), row("1", 0, "Oi")])).toEqual(["r", "1"]);
  });
});
