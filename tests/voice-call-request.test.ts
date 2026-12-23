import { beforeEach, expect, it, vi } from "vitest";
import { commerceDatabase } from "./helpers/commerce-database";
const f = vi.hoisted(() => ({ send: vi.fn(), paused: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "token" }));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://whatsapp.invalid" }) }));
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({ fetchWhatsappOutbound: f.send }));
vi.mock("@/lib/whatsapp/human-intervention", () => ({ isConversationPausedForHuman: f.paused }));
import { asksForCallNow, callingNow, startCallNow, voiceCallsEnabled } from "@/lib/voice-pilot/call-request";

const phone = "554700000000";
const control = () => ({
  organization_id: "org", line_id: "line", policy: null, enabled: true, receive: true, outbound: true, callbacks: false, muted: false,
  authorized_phone: phone, remaining: 2, max_seconds: 90, expires_at: new Date(Date.now() + 9e6).toISOString(), session_id: null, stop_session: null,
  heartbeat_at: new Date().toISOString(), worker_status: "ready", changed_at: "v",
});
function setup(patch: object = {}) {
  const { client, tables } = commerceDatabase({ voice_line_controls: [{ ...control(), ...patch }], voice_call_requests: [], conversation_messages: [] });
  const db = { from(table: string) {
    const q = client.from(table) as Record<string, unknown> & { eq: (k: string, v: unknown) => unknown };
    return Object.assign(q, { match(obj: Record<string, unknown>) { for (const [k, v] of Object.entries(obj)) q.eq(k, v); return q; } });
  } } as never;
  const call = (over: object = {}) => startCallNow(db, {
    organizationId: "org", instance: { id: "line", instance_token_encrypted: "x" }, lead: { id: "lead", metadata: {} },
    conversationId: "chat", phone, requestedAt: new Date(Date.now() - 1000).toISOString(), ...over,
  });
  return { call, tables, db };
}
beforeEach(() => {
  f.send.mockReset().mockImplementation(async () => new Response(JSON.stringify({ id: "sent" })));
  f.paused.mockReset().mockResolvedValue(false);
});
it.each(["me liga", "Me liga agora!", "Oi, pode me ligar?", "vc pode me ligar agora", "liga pra mim por favor", "Quero que você me ligue"])("entende o pedido: %s", (t) =>
  expect(asksForCallNow(t)).toBe(true));
it.each(["não me liga", "me liga amanhã", "me liga às 15h", "me liga depois", "ligação", "quem me ligou?", "me liga quando chegar o pedido"])("deixa com a conversa: %s", (t) =>
  expect(asksForCallNow(t)).toBe(false));
it("avisa primeiro e libera uma única tentativa, sem perguntar", async () => {
  const { call, tables } = setup();
  const pedido = { requestedAt: new Date(Date.now() - 1000).toISOString() };
  expect(await call(pedido)).toBe("calling");
  expect(JSON.parse(f.send.mock.calls[0][1].body)).toMatchObject({ number: phone, text: callingNow });
  expect(tables.voice_call_requests).toMatchObject([{ status: "confirmed", phone }]);
  // Nova tentativa do mesmo processamento, mesmo depois de a ligação já ter saído.
  tables.voice_call_requests[0].status = "claimed";
  expect(await call(pedido)).toBe("calling");
  expect(f.send).toHaveBeenCalledOnce();
  // Um pedido novo, feito depois, vale outra ligação.
  expect(await call({ requestedAt: new Date(Date.now() + 1000).toISOString(), now: Date.now() + 2000 })).toBe("calling");
  expect(f.send).toHaveBeenCalledTimes(2);
});
it("insistir enquanto o telefone vai tocar não gera segunda ligação", async () => {
  const { call, tables } = setup();
  await call();
  expect(await call({ requestedAt: new Date(Date.now() + 3000).toISOString() })).toBe("calling");
  expect(tables.voice_call_requests).toHaveLength(1);
  expect(f.send).toHaveBeenCalledOnce();
});
it("sem o aviso entregue, não liga", async () => {
  f.send.mockResolvedValue(new Response("{}", { status: 500 }));
  const { call, tables } = setup();
  expect(await call()).toBe("unavailable");
  expect(tables.voice_call_requests[0].status).toBe("failed");
});
it.each([
  ["saída desligada", { outbound: false }], ["motor fora do ar", { heartbeat_at: null }], ["em ligação", { session_id: "s" }],
  ["outro contato", { authorized_phone: "554711111111" }], ["sem ligações", { remaining: 0 }],
])("%s: o agente responde por mensagem", async (_name, patch) => {
  const { call, tables } = setup(patch);
  expect(await call()).toBe("unavailable");
  expect(f.send).not.toHaveBeenCalled();
  expect(tables.voice_call_requests).toHaveLength(0);
});
it("respeita humano no atendimento, saída da lista e contato fora do piloto", async () => {
  f.paused.mockResolvedValue(true);
  expect(await setup().call()).toBe("unavailable");
  f.paused.mockResolvedValue(false);
  expect(await setup().call({ lead: { id: "lead", metadata: { whatsapp_opt_out: true } } })).toBe("unavailable");
  const { db } = setup();
  expect(await voiceCallsEnabled(db, "org", "line", phone)).toBe(true);
  expect(await voiceCallsEnabled(db, "org", "line", "554711111111")).toBe(false);
  expect(f.send).not.toHaveBeenCalled();
});
