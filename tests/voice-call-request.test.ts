import { beforeEach, expect, it, vi } from "vitest";
import { commerceDatabase } from "./helpers/commerce-database";
const f = vi.hoisted(() => ({ send: vi.fn(), paused: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "token" }));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://whatsapp.invalid" }) }));
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({ fetchWhatsappOutbound: f.send }));
vi.mock("@/lib/whatsapp/human-intervention", () => ({ isConversationPausedForHuman: f.paused }));
import { asksForCallNow, handleVoiceCallRequest, requestQuestion } from "@/lib/voice-pilot/call-request";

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
  const say = (text: string, over: object = {}) => handleVoiceCallRequest(db, {
    organizationId: "org", instance: { id: "line", instance_token_encrypted: "x" }, lead: { id: "lead", metadata: {} },
    conversationId: "chat", messageId: "msg", phone, text, agentEnabled: true, ...over,
  });
  return { say, tables };
}
beforeEach(() => {
  f.send.mockReset().mockImplementation(async () => new Response(JSON.stringify({ id: "sent" })));
  f.paused.mockReset().mockResolvedValue(false);
});
it.each(["me liga", "Me liga agora!", "Oi, pode me ligar?", "vc pode me ligar agora", "liga pra mim por favor", "Quero que você me ligue"])("entende o pedido: %s", (t) =>
  expect(asksForCallNow(t)).toBe(true));
it.each(["não me liga", "me liga amanhã", "me liga às 15h", "me liga depois", "ligação", "quem me ligou?", "me liga quando chegar o pedido"])("deixa com a conversa: %s", (t) =>
  expect(asksForCallNow(t)).toBe(false));
it("pergunta antes e só confirma com um pode claro, uma vez", async () => {
  const { say, tables } = setup();
  expect(await say("pode ligar")).toBeNull();
  expect(await say("me liga")).toBe("asked");
  expect(JSON.parse(f.send.mock.calls[0][1].body)).toMatchObject({ number: phone, text: requestQuestion });
  expect(tables.voice_call_requests).toHaveLength(1);
  expect(tables.voice_call_requests[0].status).toBe("asked");
  expect(await say("pode ligar")).toBe("confirmed");
  expect(await say("pode")).toBeNull();
  expect(tables.voice_call_requests[0].status).toBe("confirmed");
  expect(f.send).toHaveBeenCalledOnce();
});
it("não aproveita um sim dado a outro assunto nem fora do prazo", async () => {
  const { say, tables } = setup();
  await say("me liga");
  tables.conversation_messages.push({ id: "x", organization_id: "org", conversation_id: "chat", direction: "inbound", text_content: "agora não", created_at: new Date(Date.now() + 1000).toISOString() });
  expect(await say("sim")).toBeNull();
  expect(tables.voice_call_requests[0].status).toBe("declined");
  const late = setup();
  await late.say("me liga");
  expect(await late.say("pode ligar", { now: Date.now() + 6 * 60000 })).toBeNull();
});
it.each([
  ["saída desligada", { outbound: false }], ["motor fora do ar", { heartbeat_at: null }], ["em ligação", { session_id: "s" }],
  ["outro contato", { authorized_phone: "554711111111" }], ["sem ligações", { remaining: 0 }],
])("%s: segue para o agente de texto", async (_name, patch) => {
  const { say, tables } = setup(patch);
  expect(await say("me liga")).toBeNull();
  expect(f.send).not.toHaveBeenCalled();
  expect(tables.voice_call_requests).toHaveLength(0);
});
it("respeita humano no atendimento e saída da lista", async () => {
  f.paused.mockResolvedValue(true);
  expect(await setup().say("me liga")).toBeNull();
  f.paused.mockResolvedValue(false);
  expect(await setup().say("me liga", { lead: { id: "lead", metadata: { whatsapp_opt_out: true } } })).toBeNull();
  expect(f.send).not.toHaveBeenCalled();
});
