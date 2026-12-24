import { describe, expect, it , vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  ready,
  readinessWindow,
  explicitVoiceReply,
} from "@/lib/voice-pilot/readiness";
import { callBrief, isVoiceService } from "@/lib/voice-pilot/brief";
import { defaultLeadQualificationConfig } from "@/lib/leads/qualification";
import {
  emptyPilot,
  enqueue,
  openSession,
  finish,
} from "@/lib/voice-pilot/control";
import { googlePath } from "@/lib/voice-pilot/locations";
describe("a reserva não habilita uma discagem", () => {
  it.each(["support", "demo", "sdr", "return"] as const)(
    "exige um sim recente e de uso único em %s",
    (purpose) => {
      const s = emptyPilot(5000);
      s.paused = false;
      const j = {
        purpose,
        id: "j",
        lead: "l",
        due: 1000,
        expires: 1e7,
        created: 10,
        consent: "agendada",
        asked: 1200,
        confirmed: 1230,
      };
      expect(enqueue(s, j)).toBe(true);
      const dial = (t: number) => openSession(s, j, t, 60, 25);
      expect(dial(1400)).toBe(false);
      const item = s.waiting[0];
      item.asked = 1200;
      expect(dial(1400)).toBe(false);
      item.confirmed = 1100;
      expect(dial(1400)).toBe(false);
      item.confirmed = 1300;
      expect(dial(1200 + readinessWindow)).toBe(false);
      expect(dial(1400)).toBe(true);
      finish(s, "j", 1500, "missed");
      expect(dial(1600)).toBe(false);
    },
  );
  it.each([
    "Agendar ligação",
    "Sim, mas amanhã",
    "não pode ligar",
    "sim?",
    "pode ligar às 16h",
    "só por mensagem",
    "ok",
    "👍",
    "pode ligar?",
    "pode ligar depois",
  ])("não aceita %s", (text) => expect(explicitVoiceReply(text)).toBe(false));
  it.each([
    "Pode me ligar agora!",
    "Pode ligar",
    "Sim, pode ligar.",
    "Beleza, pode ligar",
    "Sim",
  ])("reconhece %s", (text) => expect(explicitVoiceReply(text)).toBe(true));
  it("ignora confirmações anteriores ao horário ou posteriores ao limite", () => {
    expect(
      ready({ due: 100, expires: 500, asked: 99, confirmed: 110 }, 120),
    ).toBe(false);
    expect(
      ready({ due: 100, expires: 500, asked: 101, confirmed: 110 }, 500),
    ).toBe(false);
  });
  it("separa origem e objetivo e só pergunta o que falta", () => {
    const config = { ...defaultLeadQualificationConfig, enabled: true };
    const [a, b] = config.questions;
    const saved = { lead_qualification: { answered_question_ids: [a.id] } };
    const sales = callBrief("Ligação comercial", config, saved, { persona: "Bia", company: "Loja A" });
    expect(sales.prompt).not.toContain(a.question);
    expect(sales.prompt).toContain(b.question);
    expect(callBrief("Ligação de suporte", config, saved, { persona: "Bia", company: "Loja A" }).prompt).not.toContain(
      b.question,
    );
    expect(isVoiceService("Reserva de mesa")).toBe(false);
    expect(isVoiceService("Ligação comercial")).toBe(true);
  });
  it("remove as integrações de Ligações em ambos os painéis", () => {
    for (const admin of [true, false]) {
      expect(googlePath("meet", admin)).toContain("/agenda/pos-reuniao");
      expect(googlePath("contacts", admin)).toContain("/atendimento/contatos");
      expect(googlePath("drive", admin)).toMatch(
        /(integracoes|conexoes)\/drive$/,
      );
    }
  });
});
