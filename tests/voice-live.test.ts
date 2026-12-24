import { describe, expect, it } from "vitest";
import { closingPlan, closingText, saidLeaving } from "@/lib/voice-pilot/closing";
import { addLine, liveCalls } from "@/lib/voice-pilot/live";

describe("encerramento antes do limite", () => {
  it("avisa um minuto antes e se despede nos últimos segundos", () => {
    expect(closingPlan(600, 60)).toEqual({ hint: 540, ask: 555, end: 585 });
  });
  it("cabe em ligações curtas e nunca passa do limite", () => {
    for (const seconds of [10, 20, 45, 60, 90, 600]) for (const warn of [5, 20, 30, 60, 300]) {
      const p = closingPlan(seconds, warn)!;
      const steps = [p.hint, p.ask, p.end].filter((n): n is number => n !== null);
      expect(steps).toEqual([...steps].sort((a, b) => a - b));
      expect(steps[0]).toBeGreaterThanOrEqual(0);
      expect(p.end).toBeLessThan(seconds);
    }
  });
  it("reconhece quando o agente já avisou", () => {
    expect(saidLeaving("Olha, vou precisar desligar agora, tá?")).toBe(true);
    expect(saidLeaving("Tenho outra ligação me esperando.")).toBe(true);
    expect(saidLeaving("O plano inclui atendimento por voz.")).toBe(false);
  });
  it("as instruções proíbem falar de tempo", () => {
    for (const text of Object.values(closingText)) expect(text).toContain("Não fale em tempo");
  });
});

describe("ligação em curso", () => {
  const start = Date.parse("2026-12-24T12:00:00Z");
  it("não guarda conversa quando ela não é acompanhada", () => {
    expect(addLine({ event: "e" }, "agent", "Oi")).toEqual({ event: "e" });
  });
  it("marca o segundo de cada fala e limita o tamanho", () => {
    let call = addLine({ event: "e", since: new Date(start).toISOString(), lines: [] }, "contact", " Oi ", start + 4000);
    expect(call.lines).toEqual([{ who: "contact", at: 4, text: "Oi" }]);
    for (let i = 0; i < 200; i++) call = addLine(call, "agent", "x".repeat(900), start);
    expect(call.lines).toHaveLength(120);
    expect(call.lines![0].text).toHaveLength(600);
  });
  const db = (filters: string[]) => ({
    from: (table: string) => {
      const rows: Record<string, unknown[]> = {
        voice_line_controls: [{ line_id: "l", session_id: "s", stop_session: null, changed_at: "r", worker_status: "active", policy: null,
          live_call: { event: "e", since: new Date(start).toISOString(), lines: [{ who: "agent", at: 0, text: "Oi" }] } }],
        voice_sdr_events: [{ id: "e", kind: "incoming", reserved: 600, lead: { display_name: "Ana", phone_number: "5511999990000" } }],
        whatsapp_instances: [{ id: "l", display_name: "Loja", phone_number: "551133330000" }],
      };
      const q = new Proxy({}, { get: (_, name) => name === "then"
        ? (ok: (v: unknown) => void) => ok({ data: rows[table], error: null })
        : (...args: unknown[]) => { filters.push(table + "." + String(name) + ":" + args.join(",")); return q; } }) as never;
      return q;
    },
  }) as never;
  it("entrega a conversa só para quem administra e sempre filtra pela empresa", async () => {
    const filters: string[] = [];
    const [call] = await liveCalls(db(filters), "org", true, start + 65000);
    expect(call).toMatchObject({ name: "Ana", ending: "0000", inbound: true, status: "active", seconds: 65, limit: 600, number: "Loja" });
    expect(call.lines).toHaveLength(1);
    for (const t of ["voice_line_controls", "voice_sdr_events", "whatsapp_instances"]) expect(filters).toContain(t + ".eq:organization_id,org");
    expect((await liveCalls(db([]), "org", false, start))[0].lines).toBeNull();
  });
});
