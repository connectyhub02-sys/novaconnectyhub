import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { commerceDatabase } from "./helpers/commerce-database";
import { receiverView } from "@/lib/voice-pilot/receiver-view";
it("junta voz autorizada, agente, motor e consumo do dia da própria linha", async () => {
  const now = Date.now(), iso = new Date(now).toISOString();
  const control = { organization_id: "o", line_id: "w", policy: null, enabled: true, receive: true, outbound: false, callbacks: false, muted: false, authorized_phone: "554700000000",
    remaining: 2, max_seconds: 90, expires_at: new Date(now + 9e6).toISOString(), session_id: null, stop_session: null, heartbeat_at: iso, worker_status: "ready", last_attempt_at: null, last_seconds: null, last_result: null, changed_at: iso };
  const { client, tables } = commerceDatabase({
    whatsapp_instances: [{ id: "w", organization_id: "o", status: "connected", metadata: { agent_id: "a", behavior_config: { audioVoiceId: "v", agentEnabled: true } } }],
    customer_voices: [{ organization_id: "o", provider_voice_id: "v", consent_status: "accepted", status: "ready" }],
    voice_sdr_events: [{ organization_id: "o", line_id: "w", reserved: 90, seconds: 40, created_at: iso }, { organization_id: "o", line_id: "w", reserved: 60, seconds: null, created_at: iso }, { organization_id: "x", line_id: "w", reserved: 60, seconds: 60, created_at: iso }],
  });
  const db = { from(table: string) { const q = client.from(table) as Record<string, unknown> & { eq: (k: string, v: unknown) => unknown };
    return Object.assign(q, { match(o: Record<string, unknown>) { for (const [k, v] of Object.entries(o)) q.eq(k, v); return q; } }); } } as never;
  const view = await receiverView(db, "o", "w", control, now);
  expect(view).toMatchObject({ used: 100, ending: "0000", verdict: { ready: true, first: null } });
  expect(JSON.stringify(view)).not.toContain("554700000000");
  tables.customer_voices[0].consent_status = "revoked";
  expect((await receiverView(db, "o", "w", control, now)).verdict.ready).toBe(false);
});
