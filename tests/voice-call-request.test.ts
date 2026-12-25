import { beforeEach, expect, it, vi } from "vitest";
import { commerceDatabase } from "./helpers/commerce-database";
const f = vi.hoisted(() => ({ send: vi.fn(), paused: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: () => "token" }));
vi.mock("@/lib/whatsapp/uazapi-credentials", () => ({ loadUazapiCredentials: async () => ({ baseUrl: "https://whatsapp.invalid" }) }));
vi.mock("@/lib/whatsapp/outbound-delivery", () => ({ fetchWhatsappOutbound: f.send }));
vi.mock("@/lib/whatsapp/human-intervention", () => ({ isConversationPausedForHuman: f.paused }));
import { acceptsReturn, asksForCallNow, busyNow, callingNow, holdBusyCaller, offerReturn, returnQuestion, startCallNow, voiceCallsEnabled } from "@/lib/voice-pilot/call-request";
import { defaults } from "@/lib/voice-pilot/policy";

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

const line = { organization_id: "org", line_id: "line" };
const busy = { session_id: "s", callbacks: true, authorized_phone: null, policy: { ...defaults, scheduled: true } };
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
function queue(patch: object = {}) {
  const s = setup({ ...busy, ...patch });
  s.tables.voice_sdr_events = [];
  s.tables.whatsapp_instances = [{ id: "line", organization_id: "org", status: "connected", instance_token_encrypted: "x" }];
  const hold = () => holdBusyCaller(s.db, { organizationId: "org", lineId: "line", leadId: "lead", conversationId: "chat", phone });
  const offer = (ok = true) => offerReturn(s.db, line, async () => ok);
  return { ...s, hold, offer };
}
it("quem encontrou ocupado é chamado uma vez quando a linha libera, e só recebe a ligação depois do sim", async () => {
  const { hold, offer, tables, db, call } = queue();
  expect(await hold()).toBe(true);
  tables.voice_call_requests[0].created_at = ago(5000);
  expect(await hold()).toBe(true);
  expect(tables.voice_call_requests.filter((r) => r.status === "waiting")).toHaveLength(1);
  expect(await offer()).toBe(true);
  expect(await offer()).toBe(false);
  expect(f.send).toHaveBeenCalledOnce();
  expect(JSON.parse(f.send.mock.calls[0][1].body)).toMatchObject({ number: phone, text: returnQuestion });
  const says = (text: string) => acceptsReturn(db, { organizationId: "org", conversationId: "chat", messageId: "new", text });
  for (const yes of ["pode", "Pode ligar!", "sim", "claro", "ok", "pode sim"]) expect(await says(yes)).toBe(true);
  for (const no of ["não", "agora não", "pode ser amanhã?", "quanto custa?"]) expect(await says(no)).toBe(false);
  tables.voice_line_controls[0].session_id = null;
  expect(await call({ requestedAt: new Date(Date.now() + 1000).toISOString() })).toBe("calling");
  expect(tables.voice_call_requests.filter((r) => r.status === "confirmed")).toMatchObject([{ is_return: true }]);
});
it("um sim só vale logo depois da pergunta do retorno", async () => {
  const { hold, offer, tables, db } = queue();
  await hold(); await offer();
  tables.conversation_messages.push({ id: "z", organization_id: "org", conversation_id: "chat", direction: "outbound", occurred_at: new Date(Date.now() + 5).toISOString(), payload: {} });
  expect(await acceptsReturn(db, { organizationId: "org", conversationId: "chat", messageId: "new", text: "sim" })).toBe(false);
});
it("um de cada vez, na ordem em que ligaram", async () => {
  const { offer, tables } = queue();
  tables.voice_call_requests.push(
    { ...line, id: "2", lead_id: "b", conversation_id: "c2", phone: "554722222222", status: "waiting", created_at: ago(1000) },
    { ...line, id: "1", lead_id: "a", conversation_id: "c1", phone: "554711111111", status: "waiting", created_at: ago(60_000) });
  await offer();
  expect(tables.voice_call_requests.map((r) => [r.id, r.status])).toEqual([["2", "waiting"], ["1", "asked"]]);
  tables.voice_call_requests[1].asked_at = ago(100_000);
  expect(await offer()).toBe(true);
});
it("não chama quem já foi atendido, desistiu, passou de uma hora ou não pode receber", async () => {
  const wait = async (change: (t: ReturnType<typeof queue>["tables"]) => void, ok = true) => {
    const q = queue();
    q.tables.voice_call_requests.push({ ...line, id: "1", lead_id: "lead", conversation_id: "chat", phone, status: "waiting", created_at: ago(120_000) });
    change(q.tables);
    expect(await q.offer(ok)).toBe(false);
  };
  const wrote = (text: string) => ({ organization_id: "org", conversation_id: "chat", direction: "inbound", message_type: "text", text_content: text, occurred_at: ago(60_000) });
  await wait((t) => t.voice_sdr_events.push({ ...line, id: "e", lead_id: "lead", created_at: ago(30_000) }));
  await wait((t) => t.conversation_messages.push(wrote("não precisa mais, obrigado")));
  await wait((t) => { t.voice_call_requests[0].created_at = ago(3_700_000); });
  await wait(() => {}, false);
  expect(f.send).not.toHaveBeenCalled();
});
it("“me liga” com a linha ocupada avisa e guarda a vez; sem retorno ligado, nada é prometido", async () => {
  const { call, tables } = queue();
  expect(await call()).toBe("waiting");
  expect(JSON.parse(f.send.mock.calls[0][1].body).text).toBe(busyNow);
  expect(tables.voice_call_requests).toMatchObject([{ status: "waiting", is_return: false }]);
  expect(await call()).toBe("waiting");
  expect(f.send).toHaveBeenCalledOnce();
  const off = queue({ callbacks: false });
  expect(await off.hold()).toBe(false);
  expect(await off.call()).toBe("unavailable");
});
