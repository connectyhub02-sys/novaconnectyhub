import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/whatsapp/human-intervention", () => ({ isConversationPausedForHuman: async () => false }));
vi.mock("@/lib/billing/contract-access", () => ({ getContractAccess: async () => ({ allowed: true }) }));
vi.mock("../scripts/voice-pilot/permission", () => ({ requestPermission: vi.fn() }));
import { scheduler } from "../scripts/voice-pilot/sdr";
import { commerceDatabase } from "./helpers/commerce-database";
import type { VoiceControl } from "@/lib/voice-pilot/line-control";

const key = { organization_id: "org", line_id: "line" };
const phone = "5511911112222";
const control = (over: object) => ({ policy: null, enabled: true, receive: true, outbound: true, callbacks: false, muted: false, authorized_phone: null, remaining: 0, max_seconds: 600,
  expires_at: new Date(0).toISOString(), session_id: null, worker_status: "ready", changed_at: "1", ...over }) as VoiceControl;
function setup(c: VoiceControl) {
  const { client } = commerceDatabase({
    voice_call_requests: [{ ...key, id: "r", lead_id: "lead", conversation_id: "chat", phone, status: "confirmed", confirmed_at: new Date().toISOString() }],
    leads: [{ id: "lead", organization_id: "org", phone_number: phone, channel: "whatsapp", status: "active", metadata: {} }],
    whatsapp_instances: [{ id: "line", organization_id: "org", status: "connected", metadata: { agent_id: "agent", behavior_config: { agentEnabled: true } } }],
    voice_sdr_events: [], intelligence_events: [], customer_agenda_bookings: [],
  }) as never as { client: never };
  return scheduler(client, key, c.authorized_phone, { persona: "Bia", company: "Loja A" }, "agent", async () => c, () => true);
}
afterEach(() => vi.restoreAllMocks());
it("liga para o número de quem pediu, com o tempo por ligação e sem teto diário", async () => {
  const c = control({}), s = setup(c);
  expect(await s.limit(c, "incoming")).toBe(600);
  await s.poll(c);
  expect(await s.take()).toMatchObject({ phone, lead: "lead", kind: "requested" });
});
it("em teste, não liga para outro número", async () => {
  const c = control({ authorized_phone: "554700000000", remaining: 2, expires_at: new Date(Date.now() + 9e6).toISOString() }), s = setup(c);
  await s.poll(c);
  expect(s.hasTicket()).toBe(false);
});
