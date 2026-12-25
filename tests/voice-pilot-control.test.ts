import { describe, it, expect, vi } from "vitest";
import {
  voiceRoute,
  voiceStatus,
  voiceDecision,
  voiceIdleReason,
  voiceTakesCall,
  allowOutbound,
  type VoiceControl,
} from "@/lib/voice-pilot/line-control";
import { voiceChecks, voiceVerdict } from "@/lib/voice-pilot/health";
import { explicitVoiceReply, ready } from "@/lib/voice-pilot/readiness";
const phone = "554700000000";
const now = Date.now();
const c: VoiceControl = {
  enabled: true,
  receive: true,
  outbound: false,
  callbacks: false,
  muted: false,
  authorized_phone: phone,
  remaining: 2,
  max_seconds: 90,
  expires_at: new Date(now + 180000).toISOString(),
  session_id: null,
  stop_session: null,
  heartbeat_at: new Date(now).toISOString(),
  worker_status: "ready",
  last_attempt_at: null,
  last_seconds: null,
  last_result: null,
  changed_at: new Date(now).toISOString(),
};
describe("linha real do piloto", () => {
  it("somente o número autorizado entra na rota de voz", () => {
    expect(voiceRoute(c, phone, now)).toBe(true);
    for (const row of [
      null,
      { ...c, enabled: false },
      { ...c, receive: false },
    ])
      expect(voiceRoute(row, phone, now)).toBe(false);
    expect(voiceRoute(c, "5547900000000", now)).toBe(false);
    expect(voiceRoute(c, phone, now + 180000)).toBe(false);
    expect(
      voiceRoute({ ...c, session_id: "last", remaining: 0 }, phone, now),
    ).toBe(true);
  });
  it("consulta a empresa e a linha em conjunto", async () => {
    const match = vi.fn(() => ({ maybeSingle: () => ({ data: c }) }));
    const from = vi.fn(() => ({ select: () => ({ match }) }));
    expect(await voiceDecision({ from } as never, "a", "b", phone)).toEqual({ route: true, busy: false, managed: true });
    expect(match).toHaveBeenCalledWith({ organization_id: "a", line_id: "b" });
  });
  it("não mostra telefone completo nem conexão vencida como pronta", () => {
    expect(voiceStatus(c, now)).toMatchObject({
      ending: "0000",
      status: "ready",
    });
    expect(JSON.stringify(voiceStatus(c, now))).not.toContain(phone);
    expect(voiceStatus(c, now + 36000).status).toBe("offline");
    expect(voiceStatus({ ...c, remaining: 0 }, now).status).toBe("exhausted");
    expect(
      voiceStatus({ ...c, session_id: "1", stop_session: "1" }, now).status,
    ).toBe("stopping");
  });
  it("habilitação de saída não autoriza retorno nem substitui o aceite", () => {
    const enabled = { ...c, outbound: true };
    expect(allowOutbound(c, phone, false, now)).toBe(false);
    expect(allowOutbound(enabled, phone, true, now)).toBe(false);
    expect(
      allowOutbound({ ...enabled, callbacks: true }, phone, true, now),
    ).toBe(true);
    expect(
      allowOutbound(
        { ...enabled, callbacks: true, enabled: false },
        phone,
        true,
        now,
      ),
    ).toBe(false);
    expect(allowOutbound(enabled, "5547900000000", false, now)).toBe(false);
    expect(ready({ due: now, asked: now, expires: now + 10000 }, now)).toBe(
      false,
    );
    expect(explicitVoiceReply("Não pode ligar")).toBe(false);
    expect(explicitVoiceReply("pode ligar amanhã")).toBe(false);
    expect(explicitVoiceReply("Pode ligar agora!")).toBe(true);
  });
  it("sem motor vivo, livre e conectado a ligação vai para a resposta por mensagem", () => {
    expect(voiceTakesCall(c, phone, now)).toBe(true);
    expect(voiceTakesCall(c, phone, now + 36000)).toBe(false);
    for (const row of [
      { ...c, worker_status: "connecting" },
      { ...c, worker_status: "error" },
      { ...c, session_id: "other" },
      { ...c, muted: true },
      { ...c, receive: false },
      { ...c, remaining: 0 },
    ])
      expect(voiceTakesCall(row, phone, now)).toBe(false);
  });
  it("mudar opções não para o motor, só desligar, pausar, esgotar ou vencer", () => {
    expect(voiceIdleReason({ ...c, changed_at: "outra versão", callbacks: true }, now)).toBeNull();
    expect(voiceIdleReason({ ...c, receive: false, outbound: true }, now)).toBeNull();
    expect(voiceIdleReason({ ...c, receive: false }, now)).toBe("paused");
    expect(voiceIdleReason({ ...c, muted: true }, now)).toBe("paused");
    expect(voiceIdleReason({ ...c, enabled: false }, now)).toBe("paused");
    expect(voiceIdleReason({ ...c, remaining: 0 }, now)).toBe("exhausted");
    expect(voiceIdleReason(c, now + 180000)).toBe("expired");
  });
  it("em produção atende qualquer contato, sem contagem, validade nem teto diário", () => {
    const live = { ...c, authorized_phone: null, remaining: 0, outbound: true, expires_at: new Date(now - 1).toISOString() };
    expect(voiceTakesCall(live, "5511911112222", now)).toBe(true);
    expect(voiceTakesCall(live, "", now)).toBe(false);
    expect(allowOutbound(live, "5511911112222", false, now)).toBe(true);
    expect(voiceIdleReason(live, now)).toBeNull();
    expect(voiceStatus(live, now)).toMatchObject({ live: true, ending: null, status: "ready" });
    const checks = voiceChecks(live, { voice: true, consent: true, agent: true, used: 99999 }, now);
    expect(voiceVerdict(live, checks, now)).toEqual({ ready: true, first: null, connecting: false });
    // Os controles do dono continuam mandando.
    for (const row of [{ ...live, enabled: false }, { ...live, receive: false }, { ...live, muted: true }, { ...live, session_id: "outra" }])
      expect(voiceTakesCall(row, "5511911112222", now)).toBe(false);
  });
  it("diagnóstico aponta a primeira coisa a corrigir e só libera com tudo certo", () => {
    const facts = { voice: true, consent: true, agent: true, used: 0 };
    const verdict = (row: VoiceControl, f = facts) => voiceVerdict(row, voiceChecks(row, f, now), now);
    expect(verdict(c)).toEqual({ ready: true, first: null, connecting: false });
    expect(verdict({ ...c, receive: false })).toEqual({ ready: false, first: "Ligue “Receber ligações”.", connecting: false });
    expect(verdict(c, { ...facts, used: 175 }).ready).toBe(false);
    expect(verdict(c, { ...facts, consent: false }).first).toContain("autorização");
    const changed = (ms: number) => new Date(now - ms).toISOString();
    expect(verdict({ ...c, heartbeat_at: null, changed_at: changed(95_000) })).toMatchObject({ connecting: false, first: expect.stringContaining("fora do ar") });
    // Acabou de ligar: ainda não é falha.
    expect(verdict({ ...c, heartbeat_at: null, changed_at: changed(5_000) })).toMatchObject({ ready: false, connecting: true, first: expect.stringContaining("Aguarde") });
    expect(verdict({ ...c, worker_status: "connecting" }).connecting).toBe(true);
    expect(verdict({ ...c, worker_status: "error" })).toMatchObject({ connecting: false, first: expect.stringContaining("falhou") });
    expect(verdict({ ...c, enabled: false, heartbeat_at: null, changed_at: changed(5_000) }).connecting).toBe(false);
  });
});
