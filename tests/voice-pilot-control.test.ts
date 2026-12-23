import { describe, it, expect, vi } from "vitest";
import {
  voiceRoute,
  voiceStatus,
  routedByVoice,
  allowOutbound,
  type VoiceControl,
} from "@/lib/voice-pilot/line-control";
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
    expect(await routedByVoice({ from } as never, "a", "b", phone)).toBe(true);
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
});
